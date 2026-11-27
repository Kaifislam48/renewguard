# High-level design

## Runtime

One Cloudflare Worker serves the Vite-built React application and dispatches reserved paths to Hono. Browser requests use same-origin REST. External MCP clients send protocol messages to the same host at `/mcp`. Both adapters call business services that use D1 repositories. The database is the source of truth across requests, deployments and Claude conversations.

```text
Browser → static React assets → /api/* ─┐
                                       ├→ service → repository → D1
Claude → Streamable HTTP → /mcp ────────┘
```

The Worker accepts structured inputs. Contract source documents and inference stay with Claude. Workers isolates are transient. The transport creates request-scoped servers, while D1 supplies durable state.

## Current deployment unit

- Frontend and Worker share TypeScript types and Zod schemas. The browser never imports Worker bindings.
- The Cloudflare Vite plugin runs the Worker and local D1 emulator during development and generates the release configuration.
- Worker-first routing reserves API and MCP paths, including browser navigation. Other navigation can use the SPA fallback.
- The baseline and contract migrations establish workspaces, sessions, contracts and contract events. The readiness probe resolves the deployed tables without retrieving customer records.
- The release target is Workers static assets and a D1 database on a free-tier compatible account. No external service is required for local checks.

## Next release boundaries

REST derives workspace context from a signed, revocable session. Shared services manage creation, edits, review and archive. D1 generated columns centralize annualization and cancellation dates. The dashboard groups commitments by currency, while the calendar reads cancellation and renewal events through separate date indexes. The connector authenticates every MCP request with a dedicated evaluation key and supplies a fixed workspace, actor and MCP source to the shared services.

The evaluation journey needs no scheduled background processing. Query date windows when the calendar or dashboard opens. Sending external reminders would require a separate delivery decision.
