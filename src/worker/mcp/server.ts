import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { readinessSchema } from "../../shared/readiness";
import { getReadiness } from "../services/readiness";
import { registerContractTools } from "./tools";

export function handleMcp(request: Request, db: D1Database, origin: string) {
  const handler = createMcpHandler(() => {
    const server = new McpServer({ name: "renewguard", version: "0.1.0" });
    registerContractTools(server, db, origin);
    server.registerTool("check_readiness", {
      description: "Check whether RenewGuard can read its workspace schema.",
      inputSchema: z.strictObject({}),
      outputSchema: readinessSchema,
      annotations: { readOnlyHint: true },
    }, async () => {
      const result = await getReadiness(db);
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
        isError: result.database !== "ready",
      };
    });
    return server;
  }, { maxRequestBodySize: 32768 });
  return handler.fetch(request);
}
