# Volopay evaluation release checklist

## Verified on the evaluation Worker

- [x] Production React assets and Worker built. Strict TypeScript checks and 25 automated tests passed.
- [x] The release configuration points to the compiled Worker, serves only the client directory and routes API and MCP requests to the Worker first.
- [x] Remote D1 migrations applied or already current. Worker published with separate browser, session-signing and MCP secret bindings.
- [x] Three synthetic contracts created through the authenticated API with repeatable creation keys. Browser and connector access details prepared in a private, Git-ignored handoff file.
- [x] Public health returned HTTP 200 and D1 ready. MCP Inspector initialized, discovered six tools, ran the five contract tools, verified idempotent replay and retrieved the persisted import through REST.
- [x] Fresh hosted browser signed in, edited Example Harbor Hosting, confirmed review, reloaded the contract and verified its audit events and dashboard.

## Required before external submission

- [x] Owner supplied the Cloudflare post-claim confirmation and production dashboard showing the D1 binding. Verified the public URL, health, hosted sign-in and existing reviewed and MCP records after the claim. Local Wrangler access to the claimed account's management API remains unverified.
- [ ] Run the prompt in [the evaluator guide](EVALUATOR_GUIDE.md) from Claude. Record the returned UUID, open it in RenewGuard, then retrieve it after closing the conversation.
- [ ] Share the verified retained application URL, MCP URL, evaluator guide and private credentials with the named evaluators. Keep session-signing secrets, account tokens and claim links with the owner.

The developer's Cloudflare management MCP server is separate from RenewGuard's product connector. Evaluators only need the product connector.
