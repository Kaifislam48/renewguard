# RenewGuard

Every contract. Every deadline. Zero surprises.

The React shell, Hono API and Streamable HTTP MCP endpoint share one Workers deployment. The authenticated REST backend manages contracts and activity in D1 and computes the dashboard and deadlines. The workspace provides a financial overview, a searchable contract register, a renewal calendar, activity history, Claude setup and session settings. The authenticated Streamable HTTP endpoint imports pending contracts and reads the isolated evaluation workspace. See [MCP setup](docs/MCP_SETUP.md) for the deployed endpoint and Claude acceptance prompt.

## Run locally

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

The build emits static assets under `dist/client` and a deployable Worker plus its configuration under `dist/renewguard`. To publish with a Cloudflare account, follow the D1 and origin setup in [MCP setup](docs/MCP_SETUP.md) before running `npm run deploy`.

## Project guide

- [Product requirements](docs/PRD.md) define the assignment acceptance criteria.
- [High-level design](docs/HLD.md) describes deployment and trust boundaries.
- [Low-level design](docs/LLD.md) specifies current interfaces and planned record semantics.
- [Roadmap](docs/ROADMAP.md) sequences the remaining work within the 24-hour target.
- [Security](docs/SECURITY.md) covers evaluation data and access controls.
- [Development instructions](AGENTS.md) apply to the whole repository.
