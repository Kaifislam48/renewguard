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
  await page.getByLabel("Access code").fill(vars.DEMO_ACCESS_CODE);
  await page.getByRole("button", { name: "Open workspace" }).click();
  await page.getByRole("heading", { name: "Financial overview" }).waitFor();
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
  await page.getByRole("link", { name: "Connect Claude" }).click();
  await page.locator('a[href="#contracts/' + imported.id + '"]').waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Contracts", exact: true }).click();
  await page.getByLabel("Search contracts").fill(vendor);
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
  await page.getByText("Mobile change", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("heading", { name: "Workspace sign-in" }).waitFor();
  console.log(
    "Desktop and mobile browser workflows passed. MCP contract " + imported.id,
  );
} finally {
  await browser.close();
}
