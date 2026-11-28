import { Hono } from "hono";
import { z } from "zod";
import { dashboardSchema, deadlinesSchema, listSchema, paging } from "../../shared/contracts";
import type { WorkerEnv } from "../env";
import { activityPage, contractHistory, createContract, contractsPage, getContract, mutateContract, present } from "../services/contracts";
import { dashboard, deadlines, exportCsv, renewalRisks } from "../services/reporting";
import { jsonBody, requireSession } from "./session";

export const contracts = new Hono<WorkerEnv>();
contracts.use("*", requireSession);
contracts.get("/", async c => c.json(await contractsPage(c.env.DB, c.get("principal"), listSchema.parse(c.req.query()))));
contracts.post("/", async c => {
  const result = await createContract(c.env.DB, c.get("principal"), await jsonBody(c), c.req.header("Idempotency-Key"));
  c.header("Location", "/api/contracts/" + result.data.id);
  return c.json({ data: result.data }, result.created ? 201 : 200);
});

contracts.use("/:id/*", async (c, next) => {
  z.uuid().parse(c.req.param("id"));
  await next();
});
contracts.get("/:id", async c => {
  const row = await getContract(c.env.DB, c.get("principal"), c.req.param("id"));
  return c.json({ data: present(row) });
});
contracts.patch("/:id", async c => {
  const data = await mutateContract(c.env.DB, c.get("principal"), c.req.param("id"), "edited", await jsonBody(c));
  return c.json({ data });
});
for (const [path, action] of [["review","reviewed"],["archive","archived"]] as const) {
  contracts.post("/:id/" + path, async c => {
    const data = await mutateContract(c.env.DB, c.get("principal"), c.req.param("id")!, action, await jsonBody(c));
    return c.json({ data });
  });
}
contracts.get("/:id/events", async c => {
  const page = paging.parse(c.req.query());
  return c.json(await contractHistory(c.env.DB, c.get("principal"), c.req.param("id"), page));
});

export const reports = new Hono<WorkerEnv>()
  .get("/risks", requireSession, async c => {
    const q = paging.extend({ group: z.enum(["automatic","ordinary","unconfirmed"]).default("automatic") }).parse(c.req.query());
    return c.json(await renewalRisks(c.env.DB, c.get("principal"), q.group, q.limit, q.offset));
  })
  .get("/exports/:kind", requireSession, async c => {
    const kind = z.enum(["contracts","deadlines"]).parse(c.req.param("kind"));
    const csv = await exportCsv(c.env.DB, c.get("principal"), kind);
    return c.body(csv, 200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="renewguard-' + kind + '.csv"' });
  })
  .get("/activity", requireSession, async c => c.json(await activityPage(c.env.DB,c.get("principal"),paging.parse(c.req.query()))))
  .get("/dashboard", requireSession, async c => c.json({
    data: await dashboard(c.env.DB, c.get("principal"), dashboardSchema.parse(c.req.query())),
  }))
  .get("/deadlines", requireSession, async c => c.json(
    await deadlines(c.env.DB, c.get("principal"), deadlinesSchema.parse(c.req.query())),
  ));

