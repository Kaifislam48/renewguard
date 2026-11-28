import { describe, expect, it, vi } from "vitest";
import app from "../src/worker";
import { readinessSchema } from "../src/shared/readiness";

const origin = "http://127.0.0.1:5173";
const connectorKey = crypto.randomUUID();

function bindings(available = true) {
  const all = available ? vi.fn().mockResolvedValue({ results: [] })
    : vi.fn().mockRejectedValue(new Error("private database details"));
  return { DB: { prepare: vi.fn(() => ({ all })) } as unknown as D1Database, MCP_EVALUATION_KEY: connectorKey,
    ACCESS_LIMIT: { limit: vi.fn().mockResolvedValue({success:true}) } };
}

function mcpRequest(method: string, params: object, headers: Record<string, string> = {}) {
  return new Request(origin + "/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "x-api-key": connectorKey, ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

async function rpcBody(response: Response) {
  expect(response.status).toBe(200);
  const text = await response.text();
  const event = text.split(/\r?\n/).find((line) => line.startsWith("data:"));
  return JSON.parse(event ? event.slice(5) : text);
}

describe("foundation boundaries", () => {
  it("returns a retry interval on access throttling before database or MCP dispatch", async () => {
    const env = bindings();
    env.ACCESS_LIMIT.limit.mockResolvedValue({success:false});
    for (const request of [new Request(origin + "/api/demo/session", { method:"POST" }), mcpRequest("tools/list", {})]) {
      const response = await app.fetch(request, env);
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("60");
    }
    expect(env.DB.prepare).not.toHaveBeenCalled();
  });
  it("returns a validated readiness response without caching", async () => {
    const env = bindings();
    const response = await app.request(origin + "/api/health", {}, env);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(readinessSchema.parse(await response.json()).database).toBe("ready");
    expect(env.DB.prepare).toHaveBeenCalledOnce();
  });

  it("returns 503 and withholds database exceptions", async () => {
    const response = await app.request(origin + "/api/health", {}, bindings(false));
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(readinessSchema.parse(JSON.parse(body)).database).toBe("unavailable");
    expect(body).not.toContain("private database details");
  });

  it("keeps reserved API misses out of the SPA", async () => {
    const response = await app.request(origin + "/api/unknown", {}, bindings());
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Route not found" });
  });

  it("rejects mismatched browser origins before dispatch", async () => {
    const env = bindings();
    const request = mcpRequest("tools/list", {}, { Origin: "https://other.example" });
    expect((await app.fetch(request, env)).status).toBe(403);
    expect(env.DB.prepare).not.toHaveBeenCalled();
  });

  it("requires a configured origin for a deployed MCP host", async () => {
    const response = await app.request("https://renewguard.example/mcp", {}, bindings());
    expect(response.status).toBe(403);
  });

  it("negotiates the initialization handshake", async () => {
    const response = await app.fetch(mcpRequest("initialize", {
      protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "1.0" },
    }), bindings());
    expect((await rpcBody(response)).result.serverInfo.name).toBe("renewguard");
  });

  it("requires a configured connector key for discovery and calls", async () => {
    for (const method of ["initialize", "tools/list", "tools/call"]) {
      const request = mcpRequest(method, {});
      request.headers.delete("x-api-key");
      expect((await app.fetch(request, bindings())).status).toBe(401);
    }
    expect((await app.fetch(mcpRequest("tools/list", {}, {"x-api-key":"wrong"}), bindings())).status).toBe(401);
    expect((await app.fetch(mcpRequest("tools/list", {}), {DB: bindings().DB})).status).toBe(503);
  });

  it("advertises only evaluation reads, import and readiness", async () => {
    const response = await app.fetch(mcpRequest("tools/list", {}), bindings());
    expect((await rpcBody(response)).result.tools.map((tool: { name: string }) => tool.name).sort())
      .toEqual(["check_readiness", "create_contract", "get_contract", "get_financial_summary", "get_upcoming_deadlines", "list_contracts"]);
  });

  it.each([true, false])("reports actual storage readiness to MCP when available=%s", async (available) => {
    const response = await app.fetch(mcpRequest("tools/call", { name: "check_readiness", arguments: {} }), bindings(available));
    const result = (await rpcBody(response)).result;
    expect(readinessSchema.parse(result.structuredContent).database).toBe(available ? "ready" : "unavailable");
    expect(result.isError).toBe(!available);
  });
});
