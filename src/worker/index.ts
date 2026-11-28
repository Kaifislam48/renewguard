import { Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { ZodError } from "zod";
import { ApiError } from "./errors";
import { contracts, reports } from "./routes/contracts";
import { demo } from "./routes/session";
import type { WorkerEnv } from "./env";
import { handleMcp } from "./mcp/server";
import { equalSecret } from "./services/secrets";
import { health } from "./routes/health";

const app = new Hono<WorkerEnv>();
app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});
app.route("/api/health", health);
const limitAccess: MiddlewareHandler<WorkerEnv> = async (c, next) => {
  const limiter = c.env.ACCESS_LIMIT;
  if (!limiter) return c.json({ error: "Evaluation access unavailable" }, 503);
  const key = c.req.path + ":" + (c.req.header("CF-Connecting-IP") ?? "local");
  if (!(await limiter.limit({ key })).success) {
    c.header("Retry-After", "60");
    return c.json({ error: "Too many requests. Try again in a minute." }, 429);
  }
  await next();
};
app.use("/api/demo/session", limitAccess);
app.use("/mcp", limitAccess);
app.use("/api/*", bodyLimit({ maxSize: 32768, onError: c => c.json({ error: "Request too large" }, 413) }));
app.route("/api/demo", demo);
app.route("/api/contracts", contracts);
app.route("/api", reports);
app.all("/mcp", async (c) => {
  const trustedOrigin = c.env.APP_ORIGIN || "http://127.0.0.1:5173";
  const origin = c.req.header("Origin");
  const url = new URL(c.req.url);
  if (url.origin !== trustedOrigin || (origin !== undefined && origin !== trustedOrigin) ||
      (url.protocol !== "https:" && !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))) {
    return c.json({ error: "Origin denied" }, 403);
  }
  const expected = c.env.MCP_EVALUATION_KEY;
  if (!expected || expected.length < 32) return c.json({ error: "Connector unavailable" }, 503);
  const key = c.req.header("x-api-key");
  if (!key || key.length > 512 || !await equalSecret(key, expected)) {
    return c.json({ error: "Evaluation connector key required" }, 401);
  }
  return handleMcp(c.req.raw, c.env.DB, trustedOrigin);
});
app.notFound((c) => c.json({ error: "Route not found" }, 404));
app.onError((error, c) => {
  if (error instanceof ApiError) return c.json({ error: error.message }, error.status);
  if (error instanceof ZodError) {
    return c.json({ error: "Invalid input", fields: error.issues.map(issue => issue.path.join(".")) }, 400);
  }
  return c.json({ error: "Request failed" }, 500);
});
export default app;
