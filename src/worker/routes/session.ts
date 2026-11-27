import { equalSecret } from "../services/secrets";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { z } from "zod";
import type { WorkerEnv } from "../env";
import { ApiError } from "../errors";
import { activeSession, revokeSession, saveSession } from "../repositories/sessions";

const lifetime = 30 * 60;
const cookieName = "renewguard_session";
type Ctx = Context<WorkerEnv>;

export function enforceOrigin(c: Ctx) {
  const url = new URL(c.req.url);
  const trusted = c.env.APP_ORIGIN || "http://127.0.0.1:5173";
  if (url.origin !== trusted || c.req.header("Origin") !== trusted ||
      (url.protocol !== "https:" && !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))) {
    throw new ApiError(403, "Origin denied");
  }
}

export async function jsonBody(c: Ctx): Promise<unknown> {
  if (c.req.header("Content-Type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    throw new ApiError(415, "Expected application/json");
  }
  try {
    return await c.req.json();
  } catch {
    throw new ApiError(400, "Malformed JSON");
  }
}

function signingKey(c: Ctx) {
  if (!c.env.SESSION_SECRET || c.env.SESSION_SECRET.length < 32) throw new ApiError(503, "Evaluation access unavailable");
  return c.env.SESSION_SECRET;
}

function cookieOptions(c: Ctx) {
  return { secure: new URL(c.req.url).protocol === "https:", sameSite: "Strict" as const, httpOnly: true, path: "/" };
}

export const requireSession: MiddlewareHandler<WorkerEnv> = async (c, next) => {
  if (!c.req.header("Cookie")) throw new ApiError(401, "Session required");
  const id = await getSignedCookie(c, signingKey(c), cookieName);
  if (!id) throw new ApiError(401, "Session required");
  const session = await activeSession(c.env.DB, id, Date.now());
  if (!session) throw new ApiError(401, "Session expired or revoked");
  if (!["GET","HEAD"].includes(c.req.method)) {
    enforceOrigin(c);
    if (c.req.header("X-CSRF-Token") !== session.csrfToken) throw new ApiError(403, "Invalid CSRF token");
  }
  c.set("session", session);
  c.set("principal", { workspaceId: session.workspaceId, actor: "evaluator", source: "manual" });
  await next();
};

const loginSchema = z.strictObject({ accessCode: z.string().min(1).max(512) });
export const demo = new Hono<WorkerEnv>()
  .post("/session", async c => {
    enforceOrigin(c);
    const secret = signingKey(c);
    const expected = c.env.DEMO_ACCESS_CODE;
    if (!expected || expected.length < 32) throw new ApiError(503, "Evaluation access unavailable");
    const { accessCode } = loginSchema.parse(await jsonBody(c));
    if (!await equalSecret(accessCode, expected)) throw new ApiError(401, "Invalid credentials");
    const now = Date.now();
    const session = { id: crypto.randomUUID(), workspaceId: "evaluation", csrfToken: crypto.randomUUID(), expiresAt: now + lifetime * 1000 };
    await saveSession(c.env.DB, session, now);
    await setSignedCookie(c, cookieName, session.id, secret, { ...cookieOptions(c), maxAge: lifetime });
    return c.json({ data: { csrfToken: session.csrfToken, expiresAt: new Date(session.expiresAt).toISOString() } }, 201);
  })
  .post("/logout", requireSession, async c => {
    await revokeSession(c.env.DB, c.get("session"));
    deleteCookie(c, cookieName, cookieOptions(c));
    return c.json({ data: { loggedOut: true } });
  });
