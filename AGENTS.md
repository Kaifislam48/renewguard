# RenewGuard development instructions

Apply these rules across the repository.

- Keep a single Cloudflare Worker with static React assets and one D1 binding. Use npm and commit the lockfile with dependency changes.
- Keep React in `src/client`, shared Zod schemas in `src/shared`, and backend code in `src/worker`. Browser code may import shared schemas only from the backend boundary.
- REST routes and MCP tools call the same service for each operation. Keep SQL in repositories and apply schema changes with numbered D1 migrations. Preserve deployed migration history.
- All extraction takes place in the customer's Claude session. Never add AI inference APIs, model runtimes, embeddings, sampling requests, AI bindings or AI API keys anywhere in RenewGuard.
- Accept structured commercial terms only. Validate both MCP and REST inputs. Preserve unknown terms for human review. Store amounts as integer minor units with currency and calculate date-only deadlines deterministically.
- Resolve the workspace from verified credentials on the server before accessing business data. Scope every record query to that workspace. Never expose contract writes on the public diagnostic surface.
- Bind SQL parameters. Use atomic writes for changes and activity entries, idempotency for creation, and version checks for edits. Never log secrets, customer contracts or raw request bodies.
- Keep local credentials in ignored files and remote secrets in Wrangler. Restrict origins and keep secrets out of Vite variables.
- Use TypeScript strict mode. Check the official MCP documentation and installed declarations when changing transport or registration code.
- Run `npm run check`, `npm run build`, and validate migrations against local D1. Test both entry points, error paths, isolation, and date boundaries as the corresponding features are introduced.
- Keep implementation status accurate in the docs. Never represent sample records, simulated integrations or planned workflows as live customer functionality.
