import { Hono } from "hono";
import type { WorkerEnv } from "../env";
import { getReadiness } from "../services/readiness";

export const health = new Hono<WorkerEnv>().get("/", async (c) => {
  const result = await getReadiness(c.env.DB);
  return c.json(result, result.database === "ready" ? 200 : 503);
});
