# Assignment roadmap

The 24-hour budget starts at project kickoff. These are engineering targets. A public demonstration requires access to a Cloudflare account and a Claude account with remote connector support.

The local backend now covers evaluation sessions, persistent contracts and history, human mutation endpoints, financial summaries and the deadlines feed. The authenticated connector and all five product tools have been deployed to a temporary Cloudflare evaluation account and verified with Inspector. The human workspace now supports the dashboard, contract lifecycle, calendar, activity and integration setup. Account retention and the evaluator Claude acceptance test remain.

1. **Hours 0–3 · Foundation.** Single-deployment shell, live D1 readiness, shared REST/MCP service, migration, tests and build. This repository delivers this milestone.
2. **Hours 3–7 · Evaluation identity and contract storage.** Provision the evaluation D1 database. Bind a dedicated workspace to reviewer and connector identities, isolate all queries, and test denied access. Add contract, idempotency and activity migrations.
3. **Hours 7–12 · First persistent import.** Implement validated contract creation in the shared service, expose the MCP tool, connect Claude and verify the D1 row after the session closes. Test retry equivalence and payload conflicts.
4. **Hours 12–16 · Independent human workflow.** Implement list, detail, edit and explicit review. Show activity from both entry points. Handle stale versions and ensure failed edits produce no audit event.
5. **Hours 16–20 · Finance and calendar.** Derive annual recurring commitments per currency. Show both notice deadlines and renewal dates with links to the source contracts. Cover leap days, missing terms, zero notice and multiple currencies.
6. **Hours 20–24 · Public acceptance.** Apply remote migrations, set trusted origin, deploy and test from a separate browser session. Demonstrate an authenticated Claude import, durable identity, independent human edit, revised calendar event and audit history.

If time is tight, prioritize one complete evaluator journey with persistent, editable data. Defer attachments, outbound alerts, SSO administration and billing. Do not substitute static records or mock tools for the acceptance test.
