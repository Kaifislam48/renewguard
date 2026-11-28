import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import { parseEnv } from "node:util";
const vars = parseEnv(fs.readFileSync(".dev.vars", "utf8"));
const origin = vars.APP_ORIGIN || "http://127.0.0.1:5173";
assert.ok(
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname),
  "Run browser QA on a loopback workspace",
);
const suffix = Date.now().toString();
const vendor = "Synthetic UI " + suffix;
const renewal = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
const rpc = await fetch(origin + "/mcp", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "x-api-key": vars.MCP_EVALUATION_KEY,
  },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "create_contract",
      arguments: {
        idempotencyKey: suffix,
        title: "Imported " + suffix,
        vendorName: vendor,
        currency: "USD",
        amountMinor: 12550,
        billingCycle: "monthly",
        nextRenewalDate: renewal,
        noticeDays: 2,
        autoRenew: true,
      },
    },
  }),
});
assert.equal(rpc.status, 200);
const raw = await rpc.text();
const imported = JSON.parse(
  raw
    .split(/\r?\n/)
    .find((l) => l.startsWith("data:"))
    ?.slice(5) ?? raw,
).result.structuredContent;
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.on("dialog", (d) => d.accept());
  await page.goto(origin);
  const dashboardUrl = "**/api/dashboard?*";
  await page.route(dashboardUrl, route => route.fulfill({status:503,contentType:"text/html",body:"Service unavailable"}));
  await page.getByLabel("Access code").fill(vars.DEMO_ACCESS_CODE);
  await page.getByRole("button", { name: "Open workspace" }).click();
  await page.getByRole("heading", { name: "Financial overview" }).waitFor();
  const error = page.getByRole("alert").filter({hasText:"Workspace request failed"});
  await error.waitFor();
  assert.equal(await page.locator(".metric").count(), 0);
  await page.unroute(dashboardUrl);
  await error.getByRole("button", {name:"Retry"}).click();
  await page.locator(".metric").first().waitFor();
  await page
    .locator('a[href="#contracts/' + imported.id + '"]')
    .first()
    .waitFor();
  await page.getByRole("link", { name: "New contract", exact: true }).click();
  await page.getByLabel("Vendor name").fill(vendor);
  await page.getByLabel("Contract title").fill("Manual " + suffix);
  await page.getByRole("button", { name: "Save contract" }).click();
  await page.getByRole("link", { name: "Edit contract" }).click();
  await page.getByLabel("Contract owner").fill("Finance QA");
  await page.getByRole("button", { name: "Save contract" }).click();
  await page.getByText("Finance QA", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Confirm review" }).click();
  await page.locator(".badge.reviewed").waitFor();
  await page.getByRole("button", { name: "Archive contract" }).click();
  await page.locator(".badge.archived").waitFor();
  await page.getByRole("link", { name: "Activity history" }).click();
  await page
    .getByText("Manual " + suffix, { exact: true })
    .first()
    .waitFor();
  await page
    .getByRole("link", { name: "Renewal calendar", exact: true })
    .click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: "Upcoming events" }).click();
  await page.getByRole("heading", { name: "Next 30 days" }).waitFor();
  const observedTypes = new Set();
  for (let offset = 0; ; offset += 100) {
    const response = await page.request.get(origin + "/api/deadlines?from=" +
      new Date().toISOString().slice(0, 10) + "&to=" + renewal + "&limit=100&offset=" + offset);
    assert.equal(response.status(), 200);
    const batch = await response.json();
    for (const e of batch.data) if (e.contractId === imported.id) observedTypes.add(e.type);
    if (observedTypes.size === 2 || offset + 100 >= batch.page.total) break;
  }
  assert.deepEqual(observedTypes, new Set(["renewal", "cancellation"]));
  await page.getByRole("link", { name: "Connect Claude" }).click();
  await page.context().grantPermissions(["clipboard-read","clipboard-write"], {origin});
  await page.getByRole("button", {name:"Copy prompt"}).first().click();
  await page.getByText("Copied to clipboard.").waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /example-studio-01/);
  await page.locator('a[href="#contracts/' + imported.id + '"]').waitFor();
  await page.getByRole("link",{name:"Renewal risk center"}).click();
  assert.equal(await page.getByLabel("Renewal group").inputValue(), "automatic");
  await page.getByLabel("Renewal group").selectOption("ordinary");
  await page.getByText(/As of .* UTC/).waitFor();
  await page.getByRole("link",{name:"Review inbox",exact:true}).click();
  await page.getByRole("heading", {name:"Imports awaiting verification"}).waitFor();
  const importedLink = page.getByRole("link", {name:"Imported " + suffix});
  for (;;) {
    await page.locator("footer").waitFor();
    if (await importedLink.count()) break;
    const next = page.getByRole("button", {name:"Next",exact:true});
    assert.ok(await next.isEnabled(), "Imported contract is in the inbox");
    const first = await page.locator("main article a").first().getAttribute("href");
    await next.click();
    await page.locator('main article a[href="' + first + '"]').waitFor({state:"detached"});
  }
  await importedLink.click();
  await page.getByText(/MCP connector ·/).waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Contracts", exact: true }).click();
  await page.getByLabel("Search contracts").fill(vendor);
  await page.getByLabel("Review status").selectOption("reviewed");
  await page.getByText("No contracts match this view.").waitFor();
  await page.getByLabel("Review status").selectOption("archived");
  await page.getByRole("link", { name: "Manual " + suffix }).waitFor();
  await page.getByLabel("Review status").selectOption("pending");
  await page.getByLabel("Sort contracts").selectOption("vendorName");
  await page.getByRole("button", { name: "Descending" }).click();
  await page.getByRole("link", { name: "Imported " + suffix }).click();
  await page.getByRole("link", { name: "Edit contract" }).click();
  await page.getByLabel("Notes", { exact: true }).fill("Mobile change");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.evaluate(async (id) => {
    const path = "/api/contracts/" + id;
    const { data } = await (await fetch(path)).json();
    const r = await fetch(path, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": sessionStorage.getItem("rg.csrf"),
      },
      body: JSON.stringify({
        version: data.version,
        owner: "Concurrent reviewer",
      }),
    });
    if (!r.ok) throw Error("Concurrent edit failed");
  }, imported.id);
  await page.getByRole("button", { name: "Save contract" }).click();
  await page.getByText(/Another edit was saved/).waitFor();
  assert.equal(
    await page.locator("textarea").last().inputValue(),
    "Mobile change",
  );
  assert.equal(
    await page.getByLabel("Contract owner").inputValue(),
    "Concurrent reviewer",
  );
  await page.getByRole("button", { name: "Save contract" }).click();
  await page.waitForURL(origin + "/#contracts/" + imported.id);
  await page.getByText("Mobile change", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("Mobile change", { exact: true }).waitFor();
  await page.getByText("Concurrent reviewer", { exact:true }).waitFor();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("heading", {name:"Set up your first contract"}).waitFor();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("heading", { name: "Workspace sign-in" }).waitFor();
  console.log(
    "Desktop and mobile browser workflows passed. MCP contract " + imported.id,
  );
} finally {
  await browser.close();
}
