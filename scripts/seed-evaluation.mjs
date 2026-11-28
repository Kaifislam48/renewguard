import { readFileSync } from "node:fs";
import { join } from "node:path";

// Run only for the evaluation config prepared by the operator.
const dir = process.argv[2] ?? ".wrangler/connector-evaluation";
const { vars: { APP_ORIGIN: origin } } = JSON.parse(readFileSync(join(dir, "wrangler.json")));
if (!/^https:\/\/renewguard\.[a-z0-9-]+\.workers\.dev$/.test(origin)) throw Error("Expected an evaluation Worker origin");
const { DEMO_ACCESS_CODE: accessCode } = JSON.parse(readFileSync(join(dir, "secrets.json")));
const examples = [
  { vendorName: "Example Harbor Hosting", title: "Synthetic · Hosting agreement", amountMinor: 24900, currency: "USD",
    billingCycle: "monthly", nextRenewalDate: "2026-12-12", noticeDays: 10, autoRenew: true, category: "Infrastructure" },
  { vendorName: "Example Linden Payroll", title: "Synthetic · Payroll platform", amountMinor: 480000, currency: "EUR",
    billingCycle: "annual", nextRenewalDate: "2026-12-18", noticeDays: 30, autoRenew: true, category: "People operations" },
  { vendorName: "Example Summit Research", title: "Synthetic · Research access", amountMinor: 75000, currency: "GBP",
    billingCycle: "quarterly", nextRenewalDate: "2027-01-15", noticeDays: 0, autoRenew: false, category: "Research" },
];
const headers = { Origin: origin, "Content-Type": "application/json" };
async function post(path, data, extra = {}) {
  const response = await fetch(origin + "/api/" + path, { method: "POST", redirect: "error",
    headers: { ...headers, ...extra }, body: JSON.stringify(data) });
  if (!response.ok) throw Error(path + " returned " + response.status);
  return response;
}
const login = await post("demo/session", {accessCode});
const auth = { Cookie: login.headers.get("set-cookie").split(";")[0], "X-CSRF-Token": (await login.json()).data.csrfToken };
try {
  for (const example of examples) {
    const key = "illustrative-v1-" + example.currency;
    const result = await post("contracts", { ...example, owner: "Evaluation finance team", notes: "Illustrative synthetic contract for evaluation." },
      { ...auth, "Idempotency-Key": key });
    console.log(result.status, example.title, (await result.json()).data.id);
  }
} finally {
  await post("demo/logout", {}, auth);
}
