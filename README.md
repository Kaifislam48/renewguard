# RenewGuard

**Every contract. Every deadline. Zero surprises.**

Finance managers and operations teams at startups and SMBs can lose the opportunity to cancel weeks before a vendor charges for renewal. RenewGuard puts the notice deadline, next charge and accountable owner on one record. Claude extracts stated terms from the customer's document. RenewGuard keeps the record available for correction, review and reporting after the conversation ends.

**Founder & Product Engineer:** Kaif Islam · [GitHub](https://github.com/Kaifislam48)

[Open RenewGuard](https://renewguard.periodic-ixia.workers.dev) · [Evaluator walkthrough](docs/EVALUATOR_GUIDE.md) · [Business model](docs/BUSINESS_MODEL.md)

## Architecture

```mermaid
flowchart LR
  Human[Finance reviewer] --> UI[React workspace]
  UI --> REST[Hono REST routes]
  Claude[Customer's Claude session] --> MCP[Streamable HTTP MCP tools]
  REST --> Service[Contract and reporting services]
  MCP --> Service
  Service --> Repo[Workspace-scoped repositories]
  Repo --> D1[(Cloudflare D1)]
```

One Cloudflare Worker serves the Vite-built React/TypeScript frontend and both adapters. Tailwind CSS and Lucide support the interface. Zod validates shared inputs. The official MCP SDK handles protocol negotiation. Vitest and browser workflows exercise the application. No inference key is required.

## What evaluators can use

- Inspect currency-separated annual commitments, renewal exposure and cancellation risk.
- Create contracts manually or through MCP, review imports and correct terms. Material changes reopen human review.
- Navigate the deadline calendar, inspect persisted activity and export contracts or deadlines to CSV.
- Ongoing monitoring computes urgency when opened. Scheduled alerts, email delivery, per-user OAuth and enterprise access controls remain planned. The restricted shared workspace is for synthetic agreements only.

## Run locally

For a hosted evaluation, open the public address supplied by the project owner. Enter the browser access code on **Workspace sign-in**. The owner supplies this code privately. The dashboard, contract register, calendar and review workflow work independently of Claude. Browser sessions last 30 minutes. The owner can retrieve the hosted access code using the PowerShell command in [MCP setup](docs/MCP_SETUP.md).

Use Node 22.14 or a compatible newer LTS and npm 10 or later. From the project root run:

```sh
npm ci
npm run db:local
npm run dev
```

Open [the workspace](http://127.0.0.1:5173). Sign in with the evaluation access code. Open **Connect Claude** for connector instructions and recorded imports. The readiness probe returns 503 until the workspace migration is applied. Wrangler keeps local data under `.wrangler/state`.

The readiness check works without credentials. To use the private API, copy `.dev.vars.example` to `.dev.vars` and set independent random values for `DEMO_ACCESS_CODE`, `MCP_EVALUATION_KEY` and `SESSION_SECRET` (at least 32 characters each). Configure the exact browser origin. Stop the dev server before starting preview on the same port. See the [API contract](docs/LLD.md) for login, request bodies, filters and reporting semantics.

## Verify and release

```sh
npm run check
npm run build
npm run preview
```

With the migrated local Worker running and Microsoft Edge installed, run `npm run test:ui` from a second terminal. It signs into the loopback origin configured in `.dev.vars`, imports a clearly labeled synthetic MCP record, and checks desktop and mobile contract workflows, including concurrent editing. It leaves its synthetic records in local D1.

The build emits public assets under `dist/client` and the Worker under `dist/renewguard`. Publish with the explicit account-specific Wrangler configuration in [MCP setup](docs/MCP_SETUP.md). Its PowerShell commands bind the real D1 database, apply numbered migrations and install Worker secrets. Keep local development variables and signing keys private. To seed the three documented examples after deployment, run `node scripts/seed-evaluation.mjs .wrangler/connector-evaluation` or supply the permanent evaluation config directory. Repeating the command uses the same idempotency keys.

## Project guide

- [Product requirements](docs/PRD.md) define the assignment acceptance criteria.
- [High-level design](docs/HLD.md) describes deployment and trust boundaries.
- [Low-level design](docs/LLD.md) specifies current interfaces and planned record semantics.
- [Roadmap](docs/ROADMAP.md) sequences the remaining work within the 24-hour target.
- [Security](docs/SECURITY.md) covers evaluation data and access controls.
- [Evaluation QA](docs/QA_REPORT.md) records the verified workflows, financial checks and outstanding release criteria.
- [Development instructions](AGENTS.md) apply to the whole repository.
