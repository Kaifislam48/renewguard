# Security model

## Foundation surface

The shell and diagnostic status are public. The health query reads no customer records. A failed check returns a generic status. Every MCP operation requires the dedicated evaluation x-api-key. The Worker checks its trusted HTTPS origin and rejects a mismatched browser Origin, including the literal null origin. Non-browser clients may omit Origin. The SDK limits MCP request bodies to 32 KiB.

Use the loopback development server for local data. For release, use a dedicated HTTPS origin under the operator's control. Set APP_ORIGIN to that exact scheme, host and optional port. There is no wildcard CORS policy. Origin matching mitigates browser cross-origin access. The connector always maps the key to the synthetic evaluation workspace. Its shared credential grants read/import access until rotated. Per-user OAuth remains a production requirement.

## Evaluation REST controls

The server authenticates a high-entropy shared evaluation code. It assigns the dedicated evaluation workspace and the role-level actor `evaluator`. All evaluators with the code share this workspace and history. Keep it limited to synthetic evaluation data. Session IDs are random and HMAC-signed using Hono. D1 stores the workspace, CSRF token and absolute 30-minute expiry. Logout revokes the row immediately. Login prunes expired sessions. Rotation of the signing secret invalidates outstanding signatures.

The session cookie is HttpOnly, SameSite=Strict, Path=/ and Secure over HTTPS. Plain HTTP login is limited to loopback. Login and subsequent writes require the exact configured Origin. Authenticated writes also require the session's X-CSRF-Token header. The API caps request bodies at 32 KiB, validates structured JSON and keeps responses uncached. Missing secrets disable login. Set production secrets with `wrangler secret put DEMO_ACCESS_CODE` and `wrangler secret put SESSION_SECRET`.

## Production and connector access

- Resolve evaluation workspace and actor from verified server-side identity. Use expiring scoped connector tokens through a Claude-compatible authorization flow and an expiring HttpOnly, Secure, SameSite browser session. Protect browser writes against CSRF and reject cross-origin writes.
- Provision evaluator access out of band. Keep the public landing page separate from workspace access. Never put reusable credentials in URLs, browser bundles, repository files or demo screenshots.
- Treat every extracted field as untrusted input. Bound payloads, validate dates, monetary ranges and text lengths, parameterize SQL, and render text through React's normal escaping.
- Include the verified workspace in all record lookups and aggregates. Test isolation by requesting another workspace's valid ID. Log access outcomes and correlation IDs without tokens, original documents or contract contents.
- Give connector scopes the minimum operations for import. Require human review for uncertain terms. Record updates and their history atomically.
- Use synthetic contracts for evaluation. Revoke evaluation access and remove its data according to the agreed evaluation retention period.

## Configuration

D1 is a Worker binding. Local secrets belong in ignored `.dev.vars`; production secrets belong in Wrangler's secret store. APP_ORIGIN is ordinary configuration. The browser needs no secret or external API key. RenewGuard must never call an inference API, ship a model, request model sampling or store an AI-provider credential.
