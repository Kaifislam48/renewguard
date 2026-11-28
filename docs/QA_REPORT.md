# RenewGuard evaluation QA

**November 28, 2026 · Synthetic evaluation workspace**

The production build passed local regression testing and a hosted browser and MCP smoke test. The owner claimed the Cloudflare deployment. Public health, hosted sign-in and stored records were verified after the claim. The remaining product acceptance item is an import initiated from Claude.

## Results

- Strict TypeScript checks passed for the client, Worker and tools. Production builds of both the Worker and static assets passed.
- Vitest completed **25 passed, 0 failed, 0 skipped** across two files. The foundation suite contributed 11 cases and the D1-backed suite contributed 14. An earlier sandbox run could not register local D1 because the Wrangler registry was unwritable. The final run used the local Cloudflare runtime and executed both suites.
- Local Edge workflow completed **1 passed, 0 failed** across desktop and mobile viewport sizes. Initial attempts found a stopped development server and timing assumptions in the test. The final run waited for inbox navigation and the saved record URL before checking persistence.
- Hosted Edge smoke test completed **1 passed, 0 failed** for static security headers, session creation, dashboard rendering and reload.
- The npm registry audit of the lockfile reported **0 known vulnerabilities** across all severities. No forced dependency upgrades were applied.
- Local migrations were current. Both numbered migrations applied to the new public evaluation database.

## Functional and financial evidence

- The local browser workflow created manual and MCP records, retrieved an import by its returned UUID, edited it, confirmed human review, archived a manual contract and read the activity history. It exercised search, inbox pagination, calendar navigation, risk groups and onboarding. A mobile edit survived a stale version conflict and a browser reload alongside a second editor's owner change.
- Public MCP Inspector negotiated the protocol, discovered six tools and executed all five contract tools. It created synthetic contract `9249c4d3-a790-4d59-874b-4a37624380ed`. A retry reused that UUID. Changed terms under the same key and invalid input were rejected. Authenticated REST retrieved the same record. A separate remote D1 query confirmed integer storage, pending review and a single creation event.
- A USD 125.50 monthly import produced 150,600 annual minor units. Two calendar days before March 1, 2028 produced February 28. Local tests covered monthly, quarterly and annual cadence, mixed USD/EUR totals, maximum permitted KWD charges, integer storage of the annualized result, zero charges and zero-day notice. Tests covered invalid dates, leap years, month and year boundaries and past renewals.
- Unknown pricing is excluded from priced totals and reported separately. A past recorded renewal contributes no new upcoming charge. An unarchived contract continues to count toward annualized commitments until its terms or workflow status change. The schema has no separate end-of-term date.
- Authenticated exports include archived contracts in the contract file and active dated events in the deadline file. Tests covered authentication, quotes, commas, line breaks and spreadsheet formula prefixes.
- An injected dashboard HTTP 503 produced a visible retry action and zero financial metric cards. Retrying after recovery loaded the metrics.

## Security and reliability review

- Reviewed workspace-scoped repository reads, writes, aggregates and export queries. User values are bound to prepared statements. SQL sort columns and directions come from strict allowlists. Cross-workspace tests exercised valid IDs owned by another workspace.
- Signed, revocable 30-minute browser sessions enforce exact origin and CSRF tokens on writes. MCP has a separate credential, a fixed synthetic workspace and no edit, review or archive tools. Tests exercised unauthorized callers, forged or expired sessions, missing keys and mismatched origins. REST body limits were exercised. The MCP SDK is configured with a 32 KiB request limit.
- Added a Cloudflare rate-limit binding to login and MCP requests. Each endpoint has a separate 60-per-minute budget per connecting address per Cloudflare location. A unit test verifies HTTP 429 and Retry-After before dispatch. The hosted smoke tests verified normal traffic with the binding enabled. Distributed load behavior was outside this review. [Cloudflare rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- Reviewed React text rendering and added a same-origin content security policy, frame restrictions, nosniff and a no-referrer policy to the static application. Verified the deployed page served the policy and remained usable. Server errors now display a generic recovery message even if an upstream server returns HTML.
- Idempotency, optimistic concurrency and transactional activity writes passed integration tests, including concurrent retries, competing writers, re-review after commercial changes and rollback on a failed audit insertion.
- Application source has no raw request or contract logging. Scans found zero matches for the known current credential values in the inspected working tree and in all five final static build files. Private Wrangler configuration, local credentials and build outputs are Git-ignored. The build plugin writes a private development variables file under the Worker output directory. Publish the configured Worker and static assets only. Never distribute the entire local build tree.
- Reviewed declared and locked dependencies, application imports, Worker bindings, environment variable use and network call sites. The browser calls the same-origin API. The Worker dispatches inbound MCP requests through the SDK and uses D1. No application inference SDK, model binding, inference key, sampling request or outbound model call was found.

## Remaining limits and follow-up

The final pre-deployment review repeated all 25 tests, the production build, local migrations check, dependency audit and desktop/mobile workflow. All passed. The three local development secrets exposed in a screenshot were replaced after confirming they differed from the hosted values. The browser workflow passed again using the replacements. Public Inspector repeated the import with the original key and returned the existing record, unchanged annualization and deadline, and one creation event. The hosted D1 health endpoint returned HTTP 200 at 14:43 IST on November 28.

1. Before future deployments, confirm that the local Wrangler login can manage the claimed Worker and its D1 database. Follow the Windows instructions in [MCP setup](MCP_SETUP.md).
2. Complete the documented Claude prompt in a header-enabled Claude workspace. Record the UUID returned by Claude and verify it in the human review inbox. Inspector verifies protocol compatibility and persistence independently.
3. Shared evaluator credentials identify roles, not individuals. For customer use, introduce per-user authorization and connector OAuth, rotation, access auditing and retention policies.
4. CSV exports currently materialize a workspace in memory. Test realistic maximum workspace sizes and add bounded or streamed export processing before permitting large customer datasets. Authenticated reporting and export traffic have no dedicated per-workspace quota.
5. Deadline monitoring runs on access. Scheduled, deduplicated alerts and email delivery remain deferred. Backup restoration, disaster recovery and sustained load were outside this evaluation.
