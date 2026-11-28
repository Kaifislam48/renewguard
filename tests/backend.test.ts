import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy, type PlatformProxy, unstable_splitSqlQuery } from "wrangler";
import { generateSignedCookie } from "hono/cookie";
import app from "../src/worker";
import type { WorkerEnv } from "../src/worker/env";
import { daysRemaining, urgency } from "../src/worker/services/calendar";
import { csvCell } from "../src/worker/services/reporting";

const origin = "https://renewguard.example";
const accessCode = crypto.randomUUID();
const signingKey = crypto.randomUUID();
const connectorKey = crypto.randomUUID();
let platform: PlatformProxy<{ DB: D1Database; ACCESS_LIMIT: RateLimit }>;
let env: WorkerEnv["Bindings"];
type Auth = { Cookie: string; "X-CSRF-Token": string };
let auth: Auth;

function request(path: string, method = "GET", body?: unknown, headers: Record<string, string> = {}) {
  return app.request(origin + "/api" + path, {
    method, headers: { Origin: origin, "Content-Type": "application/json", ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }, env);
}

async function signIn() {
  const response = await request("/demo/session", "POST", { accessCode });
  expect(response.status).toBe(201);
  const cookie = response.headers.get("Set-Cookie")!;
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/Secure/i);
  expect(cookie).toMatch(/SameSite=Strict/i);
  const { data } = await response.json() as { data: { csrfToken: string } };
  return { Cookie: cookie.split(";")[0]!, "X-CSRF-Token": data.csrfToken };
}

function create(terms: object, key: string = crypto.randomUUID(), session = auth) {
  return request("/contracts", "POST", terms, { ...session, "Idempotency-Key": key });
}

const base = { vendorName: "Test Vendor", title: "Annual agreement" };
const json = async (r: Response) => {
  expect(r.ok).toBe(true);
  return JSON.parse(await r.text());
};

beforeAll(async () => {
  platform = await getPlatformProxy<{ DB: D1Database; ACCESS_LIMIT: RateLimit }>({ configPath: "wrangler.jsonc", remoteBindings: false, persist: false, envFiles: [] });
  env = { DB: platform.env.DB, ACCESS_LIMIT: platform.env.ACCESS_LIMIT, APP_ORIGIN: origin, DEMO_ACCESS_CODE: accessCode, SESSION_SECRET: signingKey, MCP_EVALUATION_KEY: connectorKey };
  for (const file of readdirSync("migrations").filter(name => name.endsWith(".sql")).sort()) {
    const statements = unstable_splitSqlQuery(readFileSync("migrations/" + file, "utf8"));
    await env.DB.batch(statements.map(sql => env.DB.prepare(sql)));
  }
  auth = await signIn();
}, 60_000);
afterAll(async () => { await platform?.dispose(); }, 30_000);

describe("evaluation API with Cloudflare local D1", () => {
  it("quotes CSV text, preserves numeric zero and neutralizes spreadsheet formulas", () => {
    for (const text of ["=1+1", "  +1", "\tformula", "\rtest", "\uFEFF＠test", "-3", "@SUM(A1)"]) {
      expect(csvCell(text).startsWith("\"'")).toBe(true);
    }
    expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(0)).toBe('"0"');
  });
  it("shares durable MCP imports with REST and enforces human review ownership", async () => {
    async function call(name: string, args: object) {
      const response = await app.request(origin + "/mcp", { method: "POST",
        headers: { "x-api-key": connectorKey, "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name, arguments: args } }),
      }, env);
      const text = await response.text();
      return JSON.parse(text.split(/\r?\n/).find(line => line.startsWith("data:"))?.slice(5) ?? text);
    }
    const terms = { vendorName: "MCP test", title: "Synthetic contract", idempotencyKey: crypto.randomUUID() };
    const imported = (await call("create_contract", terms)).result.structuredContent;
    expect(imported).toMatchObject({ created: true, reviewStatus: "pending", annualizedMinor: null, cancellationDeadline: null });
    expect((await call("create_contract", terms)).result.structuredContent).toMatchObject({ created: false, id: imported.id });
    expect((await call("create_contract", { ...terms, title: "Changed" })).result.isError).toBe(true);
    const invalid = await call("create_contract", { ...terms, reviewStatus: "reviewed", workspaceId: "outside" });
    expect(Boolean(invalid.result?.isError || invalid.error)).toBe(true);
    const row = await json(await request("/contracts/" + imported.id, "GET", undefined, auth));
    expect(row.data).toMatchObject({ id: imported.id, source: "mcp", reviewStatus: "pending" });
    const events = await json(await request("/contracts/" + imported.id + "/events", "GET", undefined, auth));
    expect(events.data).toHaveLength(1);
    expect(events.data[0]).toMatchObject({ actor: "evaluation-connector", source: "mcp" });
  });
  it("authenticates every private surface and rejects invalid credentials and CSRF", async () => {
    for (const path of ["/contracts", "/contracts/" + crypto.randomUUID(), "/dashboard", "/deadlines"]) {
      expect((await request(path)).status).toBe(401);
    }
    expect((await request("/demo/session", "POST", { accessCode: "wrong" })).status).toBe(401);
    expect((await request("/demo/session", "POST", { accessCode }, { Origin: "https://elsewhere.example" })).status).toBe(403);
    expect((await request("/contracts", "POST", base, { Cookie: auth.Cookie })).status).toBe(403);
    expect((await request("/contracts", "POST", base, { ...auth, Origin: "null" })).status).toBe(403);
    expect((await request("/contracts", "GET", undefined, { Cookie: auth.Cookie + "invalid" })).status).toBe(401);
    expect((await request("/demo/logout", "POST", undefined, { Cookie: auth.Cookie })).status).toBe(403);
  });

  it("revokes a signed session at logout and rejects expired sessions", async () => {
    const other = await signIn();
    expect((await request("/demo/logout", "POST", undefined, other)).status).toBe(200);
    expect((await request("/contracts", "GET", undefined, other)).status).toBe(401);
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO evaluation_sessions VALUES (?, 'evaluation', ?, ?)").bind(id, crypto.randomUUID(), Date.now() - 1000).run();
    const cookie = await generateSignedCookie("renewguard_session", id, signingKey);
    expect((await request("/contracts", "GET", undefined, { Cookie: cookie })).status).toBe(401);
  });

  it("rejects malformed or oversized input, invalid dates, amounts and server-owned fields", async () => {
    for (const fields of [{ vendorName: " " }, { nextRenewalDate: "2027-02-29" }, { noticeDays: -1 },
      { currency: "XYZ" }, { amountMinor: 1.2 }, { amountMinor: -1 }, { billingCycle: "weekly" },
      { source: "mcp" }, { workspaceId: "other" }, { reviewStatus: "reviewed" }]) {
      expect((await create({ ...base, ...fields })).status).toBe(400);
    }
    expect((await request("/contracts", "POST", base, auth)).status).toBe(400);
    expect((await create({ ...base, notes: "x".repeat(33000) })).status).toBe(413);
    const bad = await app.request(origin + "/api/contracts", { method: "POST", headers: {
      ...auth, Origin: origin, "Content-Type": "application/json" }, body: "{" }, env);
    expect(bad.status).toBe(400);
  });

  it("creates exactly once across concurrent retries and detects idempotency conflicts after edits", async () => {
    const key = crypto.randomUUID();
    const pair = await Promise.all([create(base, key), create({ title: base.title, vendorName: base.vendorName, amountMinor: null }, key)]);
    expect(pair.map(r => r.status).sort()).toEqual([200, 201]);
    const [first, second] = await Promise.all(pair.map(json));
    expect(first.data.id).toBe(second.data.id);
    expect(first.data).toMatchObject({ source: "manual", reviewStatus: "pending", annualizedMinor: null, autoRenew: null, cancellationDeadline: null, renewalUrgency: "unknown" });
    const path = "/contracts/" + first.data.id;
    expect((await json(await request(path + "/events", "GET", undefined, auth))).data).toHaveLength(1);
    await json(await request(path, "PATCH", { version: 1, notes: "Changed" }, auth));
    expect((await create({ ...base, title: "Different" }, key)).status).toBe(409);
    const retry = await json(await create(base, key));
    expect(retry.data.version).toBe(2);
  });

  it("has one winning editor, resets reviewed commercial changes and preserves activity history", async () => {
    const { data } = await json(await create({ ...base, amountMinor: 1000, currency: "USD", billingCycle: "monthly" }));
    const path = "/contracts/" + data.id;
    await json(await request(path + "/review", "POST", { version: 1 }, auth));
    const metadata = await json(await request(path, "PATCH", { version: 2, owner: "Finance" }, auth));
    expect(metadata.data.reviewStatus).toBe("reviewed");
    const outcomes = await Promise.all([1234, 5678].map(amountMinor => request(path, "PATCH", { amountMinor, version: 3 }, auth)));
    expect(outcomes.map(r => r.status).sort()).toEqual([200, 409]);
    const saved = await json(outcomes.find(r => r.ok)!);
    expect(saved.data).toMatchObject({ version: 4, reviewStatus: "pending", currency: "USD" });
    await json(await request(path + "/archive", "POST", { version: 4 }, auth));
    expect((await request(path, "PATCH", { version: 5, amountMinor: 0 }, auth)).status).toBe(409);
    const history = await json(await request(path + "/events", "GET", undefined, auth));
    expect(history.data.map((e: {type: string}) => e.type)).toEqual(["archived","edited","edited","reviewed","created"]);
    expect(history.data[1].changes.reviewStatus).toEqual({ before: "reviewed", after: "pending" });
  });

  it("isolates contracts, idempotency, history and reports by workspace", async () => {
    const otherId = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO workspaces (id, name) VALUES ('other','Other')").run();
    await env.DB.prepare("INSERT INTO evaluation_sessions VALUES (?, 'other', ?, ?)").bind(otherId, "other-token", Date.now() + 60000).run();
    const other = { Cookie: await generateSignedCookie("renewguard_session", otherId, signingKey), "X-CSRF-Token": "other-token" };
    const key = crypto.randomUUID();
    const { data } = await json(await create({ ...base, vendorName: "Private entry" }, key, other));
    await json(await create(base, key));
    const path = "/contracts/" + data.id;
    expect((await request(path, "GET", undefined, auth)).status).toBe(404);
    expect((await request(path + "/events", "GET", undefined, auth)).status).toBe(404);
    expect((await request(path + "/review", "POST", { version: 1 }, auth)).status).toBe(404);
    expect((await json(await request("/contracts?search=Private", "GET", undefined, auth))).data).toEqual([]);
    expect((await json(await request("/dashboard", "GET", undefined, other))).data.activeContracts).toBe(1);
    expect((await request("/activity")).status).toBe(401);
    const activity = await json(await request("/activity?limit=1", "GET", undefined, other));
    expect(activity.page.total).toBe(1);
    expect(activity.data[0]).toMatchObject({ contractId: data.id, type: "created", title: base.title });
  });

  it("annualizes and groups priced records by currency, counts exclusions and resolves UTC deadlines", async () => {
    // Use the isolated workspace from a new session, independent of other test records.
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO workspaces (id, name) VALUES ('report','Reports')").run();
    await env.DB.prepare("INSERT INTO evaluation_sessions VALUES (?, 'report', 'report-token', ?)").bind(id, Date.now() + 60000).run();
    const session = { Cookie: await generateSignedCookie("renewguard_session", id, signingKey), "X-CSRF-Token": "report-token" };
    const terms = { ...base, nextRenewalDate: "2028-03-01", category: "Software" };
    for (const [amountMinor, currency, billingCycle, noticeDays] of [[12550,"USD","monthly",2],[100,"USD","quarterly",0],[500,"EUR","annual",1]]) {
      await json(await create({ ...terms, amountMinor, currency, billingCycle, noticeDays }, crypto.randomUUID(), session));
    }
    await json(await create({ ...terms, explicitCancellationDate: "2028-02-01", noticeDays: 6 }, crypto.randomUUID(), session));
    const d = (await json(await request("/dashboard?asOf=2028-02-29&days=1", "GET", undefined, session))).data;
    expect(d).toMatchObject({ upcomingRenewals: 4, overdueCancellations: 2, pendingReview: 4, unpricedCommitments: 1, unpricedUpcoming: 1,
      byCurrency: [{ currency: "EUR", annualizedMinor: "500", upcomingExposureMinor: "500" },
        { currency: "USD", annualizedMinor: "151000", upcomingExposureMinor: "12650" }] });
    expect(d.byCategory[1]).toMatchObject({ category: "Software", currency: "USD", annualizedMinor: "151000" });
    const dates = await json(await request("/deadlines?asOf=2028-02-29&from=2028-02-28&to=2028-03-01", "GET", undefined, session));
    expect(dates.page.total).toBe(7);
    expect(dates.data[0]).toMatchObject({ date: "2028-02-28", daysRemaining: -1, urgency: "overdue" });
    expect(dates.data[1]).toMatchObject({ date: "2028-02-29", daysRemaining: 0, urgency: "due_today" });
    expect(dates.data.filter((e: {date: string}) => e.date === "2028-03-01")).toHaveLength(5);
    const result = await json(await request("/contracts?search=vendor&currency=USD&sort=title&limit=1&offset=1", "GET", undefined, session));
    expect(result.data).toHaveLength(1);
    expect(result.page.total).toBe(2);
    expect((await request("/contracts?limit=101", "GET", undefined, session)).status).toBe(400);
  });

  it("handles UTC year boundaries and urgency cutoffs", () => {
    expect(daysRemaining("2028-01-01", "2027-12-31")).toBe(1);
    expect(daysRemaining("2024-03-11", "2024-03-09")).toBe(2);
    expect([null, -1, 0, 7, 8, 30, 31].map(urgency)).toEqual(["unknown","overdue","due_today","urgent","upcoming","upcoming","later"]);
  });

  it("stores maximum charges as integers and preserves expired renewals without forecasting another charge", async () => {
    const terms = { ...base, currency:"KWD", billingCycle:"monthly", amountMinor:100_000_000_000,
      nextRenewalDate:"2000-03-01", noticeDays:1 };
    const { data } = await json(await create(terms));
    expect(data).toMatchObject({annualizedMinor:1_200_000_000_000, cancellationDeadline:"2000-02-29", renewalUrgency:"overdue"});
    const types = await env.DB.prepare("SELECT typeof(amountMinor) AS amount, typeof(annualizedMinor) AS annual FROM contracts WHERE workspaceId=? AND id=?")
      .bind("evaluation",data.id).first();
    expect(types).toEqual({amount:"integer", annual:"integer"});
    const report = await json(await request("/dashboard?asOf=2000-03-02", "GET", undefined, auth));
    expect(report.data.byCurrency).toContainEqual({currency:"KWD", annualizedMinor:"1200000000000", upcomingExposureMinor:"0"});
    expect((await create({...terms,amountMinor:terms.amountMinor + 1})).status).toBe(400);
  });

  it("prioritizes persisted dates, separates renewal terms and exports authenticated records", async () => {
    const ids: string[] = [];
    for (const days of [-1, 0, 7, 8, 30, 31]) {
      const date = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
      const { data } = await json(await create({ ...base, title: "=formula", nextRenewalDate: date, autoRenew: true, noticeDays: 0 }));
      ids.push(data.id);
    }
    type Risk = { id: string; priority: string };
    const risks = (await json(await request("/risks?group=automatic&limit=100", "GET", undefined, auth))).data as Risk[];
    expect(risks.filter(r => ids.includes(r.id)).map(r => r.priority)).toEqual(["overdue","critical","critical","upcoming","upcoming","normal"]);
    for (const group of ["ordinary","unconfirmed"]) {
      const other = await json(await request("/risks?group=" + group, "GET", undefined, auth));
      expect(other.data.some((r: Risk) => ids.includes(r.id))).toBe(false);
    }
    await json(await request("/contracts/" + ids[0] + "/archive", "POST", { version: 1 }, auth));
    for (const kind of ["contracts","deadlines"]) {
      const path = "/exports/" + kind;
      expect((await request(path)).status).toBe(401);
      const response = await request(path, "GET", undefined, auth);
      expect(response.headers.get("Content-Disposition")).toContain(kind + ".csv");
      const csv = await response.text();
      expect(csv.includes(ids[0]!)).toBe(kind === "contracts");
      expect(csv).toContain(ids[1]);
      expect(csv).toContain('"\'=formula"');
    }
    expect((await request("/risks")).status).toBe(401);
  });

  it("rolls back a contract write if its audit insert fails", async () => {
    const { data } = await json(await create(base));
    const path = "/contracts/" + data.id;
    await env.DB.prepare(`CREATE TRIGGER test_reject_edit BEFORE INSERT ON contract_events
      WHEN NEW.type = 'edited' BEGIN SELECT RAISE(ABORT, 'test failure'); END`).run();
    try {
      const failed = await request(path, "PATCH", { version: 1, notes: "Must roll back" }, auth);
      expect(failed.status).toBe(500);
      expect(await failed.json()).toEqual({ error: "Request failed" });
      const current = await json(await request(path, "GET", undefined, auth));
      expect(current.data).toMatchObject({ version: 1, notes: null });
      expect((await json(await request(path + "/events", "GET", undefined, auth))).page.total).toBe(1);
    } finally {
      await env.DB.prepare("DROP TRIGGER test_reject_edit").run();
    }
  });

  it("treats zero as priced, preserves missing terms and excludes archives from exposure", async () => {
    const search = crypto.randomUUID();
    const { data } = await json(await create({ ...base, title: search, amountMinor: 0, currency: "JPY",
      nextRenewalDate: "2032-01-01", billingCycle: "annual", noticeDays: 1, autoRenew: false }));
    expect(data).toMatchObject({ annualizedMinor: 0, cancellationDeadline: "2031-12-31", autoRenew: false });
    const path = "/contracts/" + data.id;
    const dashboardPath = "/dashboard?asOf=2031-12-31&days=1";
    const before = (await json(await request(dashboardPath, "GET", undefined, auth))).data;
    const cleared = await json(await request(path, "PATCH", { version: 1, currency: null, noticeDays: null }, auth));
    expect(cleared.data).toMatchObject({ amountMinor: 0, annualizedMinor: null, cancellationDeadline: null });
    await json(await request(path + "/archive", "POST", { version: 2 }, auth));
    const after = (await json(await request(dashboardPath, "GET", undefined, auth))).data;
    expect(after.upcomingRenewals).toBe(before.upcomingRenewals - 1);
    expect(after.pendingReview).toBe(before.pendingReview - 1);
    expect((await json(await request("/contracts?search=" + search, "GET", undefined, auth))).page.total).toBe(0);
    expect((await json(await request("/contracts?reviewStatus=archived&search=" + search, "GET", undefined, auth))).page.total).toBe(1);
  });
});
