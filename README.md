# RenewGuard

**Every contract. Every deadline. Zero surprises.**

I built RenewGuard for the person who owns vendor spend at a small company. When a contract renews on March 1, putting March 1 on the calendar can already be too late. Finance needs the last day it can give notice, the person responsible for the agreement, and confidence that someone checked the terms.

RenewGuard keeps those details together. A finance manager can enter an agreement directly or import its terms from Claude, then manage it in the browser after the conversation ends.

**Kaif Islam, Founder & Product Engineer** · [GitHub profile](https://github.com/Kaifislam48)

[Open the live workspace](https://renewguard.periodic-ixia.workers.dev) · [Try the Claude connector](docs/EVALUATOR_GUIDE.md) · [Business model and pricing hypotheses](docs/BUSINESS_MODEL.md)

## Follow one renewal

Sign in to the live workspace with the privately supplied evaluation code. The shared workspace contains synthetic agreements. To try the workflow without changing an existing example, choose **New contract** and enter your own synthetic record.

1. Set the price to **USD 125.50 monthly**, renewal to **March 1, 2028**, and cancellation notice to **2 days**. In the amount field, enter `12550` minor units. Leave the explicit cancellation date empty.
2. Open the saved contract. The annual commitment is **USD 1,506.00**. The cancellation deadline is **February 28** because 2028 is a leap year.
3. Choose **Edit contract**, move the renewal to **March 5**, and save. The deadline moves to **March 3**. Confirm review, then reload to see the saved terms and activity history.

The same record feeds the renewal calendar, risk queue and financial overview. The overview groups commitments by currency and estimates exposure from upcoming billing-period charges. Finance can export the register and deadlines to CSV for a budget review.

## Product decisions

- **Let the customer bring Claude.** Extraction happens in the customer's Claude session. The connector sends structured terms to RenewGuard. All subsequent date and money calculations are deterministic, and the application requires no inference key.
- **Keep a person responsible for the terms.** Imports enter a review inbox. Unknown terms stay unknown. A material edit reopens review, and each saved change records its source and version.
- **Keep the first release focused on decisions before renewal.** The workspace calculates urgency when opened. Scheduled notifications, individual customer accounts and per-user connector authorization are future work. The current deployment is for synthetic evaluation. [Security model](docs/SECURITY.md) · [Roadmap](docs/ROADMAP.md)

## Architecture

```mermaid
flowchart LR
  Reviewer[Finance reviewer] --> UI[React workspace]
  UI --> REST[Hono REST API]
  Claude[Customer's Claude session] --> MCP[Streamable HTTP MCP tools]
  REST --> Service[Contract and reporting services]
  MCP --> Service
  Service --> Repo[Workspace-scoped repositories]
  Repo --> D1[(Cloudflare D1)]
```

One Cloudflare Worker serves the Vite-built React and TypeScript application, the Hono API and the official MCP SDK endpoint. The frontend uses Tailwind CSS and Lucide. Both entry points validate inputs with Zod and use the same services. D1 stores money in integer minor units. A contract mutation and its audit event commit together. Creation keys make retries safe, and version checks protect concurrent edits. [Architecture](docs/HLD.md) · [API and financial calculations](docs/LLD.md)

## Run locally

Use Node.js 22.14 or a compatible newer LTS and npm 10 or later. From the repository root:

1. Copy `.dev.vars.example` to `.dev.vars`. Set independent random values of at least 32 characters for `DEMO_ACCESS_CODE`, `SESSION_SECRET` and `MCP_EVALUATION_KEY`. Set `APP_ORIGIN` to `http://127.0.0.1:5173` for the default port.
2. Install dependencies, apply local migrations and start the app:

   ```sh
   npm ci
   npm run db:local
   npm run dev
   ```

3. Open [the local workspace](http://127.0.0.1:5173), enter your local browser access code and select **Open workspace**. Wrangler persists local D1 data under `.wrangler/state`.

## Verify and deploy

```sh
npm run check
npm run build
```

The checks cover TypeScript and Vitest, including D1 integration tests for idempotency, currency separation, leap years, isolation and concurrent edits. With the development server running and Microsoft Edge installed, run `npm run test:ui` from another terminal to exercise the desktop and mobile workflows with synthetic data. [Verification results and known limitations](docs/QA_REPORT.md)

Deploy the Worker with its account-specific D1 binding, exact HTTPS origin and Worker secrets. Only `dist/client` is the public static asset directory. The deployment guide includes PowerShell commands, database migrations and the connector acceptance prompt. [Deployment and MCP setup](docs/MCP_SETUP.md) · [Release checklist](docs/SUBMISSION_CHECKLIST.md)
