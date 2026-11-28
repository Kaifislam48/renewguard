# Connect Claude to RenewGuard

RenewGuard serves the official MCP SDK over Streamable HTTP at `/mcp`. The connector has import and read access to the isolated synthetic evaluation workspace. Browser sign-in uses a separate credential. Model inference takes place in Claude.

## Open the financial workspace

Open the deployed origin in a browser. Run the following PowerShell command from the project root to copy the browser access code, then paste it into **Workspace sign-in**. This credential is separate from the Claude connector key.

~~~powershell
Set-Clipboard -Value ((Get-Content -Raw .wrangler\connector-evaluation\secrets.json | ConvertFrom-Json).DEMO_ACCESS_CODE)
~~~

## Connect to the deployed evaluation

**Endpoint:** `https://renewguard.secret-william.workers.dev/mcp`

Cloudflare issued this temporary deployment on November 28, 2026 with a 60-minute claim window. Complete the Cloudflare claim to retain the URL and D1 records. All commands below are for Windows PowerShell in the project directory.

1. Open **Customize → Connectors → Add custom connector** in Claude. For Team or Enterprise, an authorized administrator can add a Web connector through organization settings.
2. Name it **RenewGuard Evaluation**, enter the endpoint above and choose Streamable HTTP if prompted.
3. Select **No sign-in** and add a **required** `x-api-key` under **Request headers**. To copy just the evaluation connector key on the deployment machine, run the following command. Paste it directly into the header-value field.

   ~~~powershell
   Set-Location -LiteralPath 'C:\Users\kaifi\Desktop\Volopay Assigment'
   Set-Clipboard -Value ((Get-Content -Raw .wrangler\connector-evaluation\secrets.json | ConvertFrom-Json).MCP_EVALUATION_KEY)
   ~~~

4. Save the connector, clear the clipboard with `Set-Clipboard -Value ' '`, open a new conversation and enable RenewGuard in the connectors menu. Keep secrets out of the conversation, URL and tool arguments.
5. Anthropic currently offers request headers to a limited set of organizations. If your dialog lacks **Request headers**, this demo authentication mode is unavailable for that account. Use a header-enabled Claude workspace for this evaluation. Per-user OAuth is the migration path.

[Anthropic custom connector settings and request headers](https://claude.com/docs/connectors/custom/add-unlisted) · [Public HTTPS network requirements](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp)

## Reproducible Claude acceptance prompt

> Use the RenewGuard Evaluation connector. Import this synthetic contract once. Vendor is Cedar Example Studio, title is Analytics subscription, price is USD 125.50 monthly, next renewal is March 1, 2028, and cancellation requires two calendar days of notice. The owner, category and automatic-renewal flag are unknown. Use idempotency key cedar-claude-eval-01. Return the record ID, review status, currency, annualized amount, cancellation deadline and record reference. Retry the same import with identical terms and the same key, then retrieve it by ID. Tell me whether both calls refer to the same record.

Expected fresh result: pending review, source `mcp`, `amountMinor=12550`, `annualizedMinor=150600`, deadline `2028-02-28`. A retry returns the original ID and `created=false`. A later authenticated human edit may change the values returned on retry. In a new conversation, ask Claude to list pending contracts matching Cedar, retrieve the record, list both event types from 2028-02-28 through 2028-03-01, and give the currency-separated financial summary as of 2028-02-28 with a three-day horizon.

The returned application URL opens the contract in the evaluation workspace after sign-in. The record URL is an authenticated REST resource. To verify that resource independently in PowerShell, use the existing evaluation credentials:

~~~powershell
$origin = 'https://renewguard.secret-william.workers.dev'
$credentials = Get-Content -Raw .wrangler\connector-evaluation\secrets.json | ConvertFrom-Json
$login = Invoke-RestMethod -Method Post -Uri "$origin/api/demo/session" -Headers @{ Origin = $origin } -ContentType 'application/json' -SessionVariable rgSession -Body (@{ accessCode = $credentials.DEMO_ACCESS_CODE } | ConvertTo-Json)
$contractId = Read-Host 'Contract UUID returned by Claude'
(Invoke-RestMethod -Uri "$origin/api/contracts/$contractId" -WebSession $rgSession).data
(Invoke-RestMethod -Uri "$origin/api/contracts/$contractId/events" -WebSession $rgSession).data
Invoke-RestMethod -Method Post -Uri "$origin/api/demo/logout" -WebSession $rgSession -Headers @{ Origin = $origin; 'X-CSRF-Token' = $login.data.csrfToken }
Remove-Variable credentials,login,rgSession
~~~

## What each tool can do

- `create_contract` validates commercial terms, forces the connector actor and source, and calls the shared creation service. One D1 transaction stores the pending contract and audit event. Omit unknown terms or pass null. Reuse the same idempotency key on retries.
- `list_contracts` searches stored vendor/title text and filters reviewStatus, with bounded limit/offset pagination. `get_contract` retrieves the current record by UUID.
- `get_upcoming_deadlines` returns separate renewal and cancellation events in an inclusive future window. Defaults span today through 30 days ahead.
- `get_financial_summary` reports active and pending counts, known annualized amounts, upcoming exposure and exclusions. Money totals are exact minor-unit strings grouped by currency.
- `check_readiness` checks the migrated D1 schema. The endpoint authenticates initialization, discovery and tool execution before dispatch.

The key grants shared evaluation access until rotated. All holders can read synthetic data and import contracts. The human API owns edits, review and archival. Production migration should introduce OAuth 2.1 authorization code with PKCE, protected-resource metadata, short-lived audience-bound access tokens, per-user workspace mapping and explicit read/import scopes. Keep the existing shared service boundary.

## Keep the existing Cloudflare deployment

The private claim link is in an ignored local file. Open it and finish the Cloudflare sign-in or sign-up and claim flow before expiration.

~~~powershell
Start-Process -FilePath ((Get-Content -Raw .wrangler\connector-evaluation\claim.txt).Trim())
npx.cmd --no-install wrangler login
npx.cmd --no-install wrangler whoami
~~~

Choose the claimed account if your login has multiple accounts. Its current remote D1 UUID is `10878a35-07e0-43ca-b576-28fbeaa19a29`. Both migrations were applied. To update the claimed deployment from this checkout:

~~~powershell
$cfg = '.wrangler/connector-evaluation/wrangler.json'
npm.cmd run check
npm.cmd run build
npx.cmd --no-install wrangler d1 migrations apply DB --remote --config $cfg
npx.cmd --no-install wrangler deploy --config $cfg --secrets-file .wrangler/connector-evaluation/secrets.json
~~~

[Cloudflare temporary account claiming and expiration](https://developers.cloudflare.com/workers/platform/claim-deployments/)

## Provision a fresh permanent deployment

Use this path after the temporary account expires or for a new account. Sign up or sign in at the Cloudflare dashboard, enable Workers and register a workers.dev subdomain under **Workers & Pages**. Run these commands in the project root. Use a new synthetic evaluation database. For an existing database, use its verified UUID and skip creation.

~~~powershell
npx.cmd --no-install wrangler login
npx.cmd --no-install wrangler whoami
npx.cmd --no-install wrangler d1 create renewguard-evaluation --update-config=false
$dbId = [guid](Read-Host 'Paste the database UUID printed by Wrangler')
$subdomain = Read-Host 'Your workers.dev account subdomain only'
$origin = "https://renewguard.$subdomain.workers.dev"
$dir = '.wrangler/permanent-evaluation'
New-Item -Force -ItemType Directory -Path $dir | Out-Null
$cfg = "$dir/wrangler.json"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$config = @{
  name = 'renewguard'; main = '../../dist/renewguard/index.js'; no_bundle = $true
  compatibility_date = '2026-11-01'; workers_dev = $true; vars = @{ APP_ORIGIN = $origin }
  assets = @{ directory = '../../dist/client'; not_found_handling = 'single-page-application'; run_worker_first = @('/api','/api/*','/mcp','/mcp/*') }
  d1_databases = @(@{ binding = 'DB'; database_name = 'renewguard-evaluation'; database_id = $dbId.ToString(); migrations_dir = '../../migrations' })
}
[IO.File]::WriteAllText((Join-Path $pwd $cfg), ($config | ConvertTo-Json -Depth 6), $utf8)
# Generate three independent 256-bit credentials once, in an ignored local file.
node --input-type=module -e "import fs from 'node:fs'; import {randomBytes} from 'node:crypto'; const keys=['MCP_EVALUATION_KEY','SESSION_SECRET','DEMO_ACCESS_CODE']; fs.writeFileSync('.wrangler/permanent-evaluation/secrets.json',JSON.stringify(Object.fromEntries(keys.map(k=>[k,randomBytes(32).toString('hex')]))),{flag:'wx'});"
npm.cmd ci
npm.cmd run check
npm.cmd run build
npx.cmd --no-install wrangler d1 migrations apply DB --remote --config $cfg
npx.cmd --no-install wrangler deploy --config $cfg --secrets-file "$dir/secrets.json"
Invoke-RestMethod "$origin/api/health"
~~~

Use the HTTPS address Wrangler actually prints, followed by `/mcp`. The format is `https://renewguard.<account-subdomain>.workers.dev/mcp`. For these new credentials, substitute `.wrangler/permanent-evaluation/secrets.json` in the clipboard and REST commands above. The source configuration retains the existing local D1 ID.

To rotate just the connector credential, generate a fresh random value in a password manager and enter it at Wrangler's masked prompt. Update Claude and the local secret source used for later deployments.

~~~powershell
npx.cmd --no-install wrangler secret put MCP_EVALUATION_KEY --config $cfg
~~~

## MCP Inspector and verification

The Worker uses the pinned official server SDK 2.4.0 and its Web-standard `createMcpHandler`. Hono supplies the original Request; the SDK implements negotiation, tool discovery, schema validation, execution and Streamable HTTP responses. No AI-provider key or inference SDK is used.

For interactive inspection on the repository's Node 22.14 environment, start the compatible official Inspector locally. Leave its proxy authentication enabled. In the Inspector select **Streamable HTTP**, enter the evaluation URL and set `x-api-key` using its custom headers control. Use **Connect**, **List Tools**, then call `create_contract` twice with the prompt's values. Try a negative amount and confirm an error. Inspector CLI 1.0.7 was used for the live checks. A newer Node runtime can run the current Inspector version.

~~~powershell
npx.cmd --yes @modelcontextprotocol/inspector@1.0.7
~~~

Public checks made on November 28, 2026: Inspector initialized, discovered six tools, created record `963514f8-2162-496c-aff7-93c1c8f20d7e`, and executed all five contract tools. Identical retries reused the UUID. A changed-body retry and a negative price produced errors. Authenticated REST returned the same record and a single creation event. An independent remote D1 query confirmed the evaluation workspace, MCP source, pending status, version 1 and one creation event. The deployed Claude custom connector still requires the evaluator's test above.

[Official Inspector guide](https://modelcontextprotocol.io/docs/tools/inspector) · [SDK for Web-standard runtimes](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard) · [Cloudflare Streamable HTTP transport](https://developers.cloudflare.com/agents/model-context-protocol/protocol/transport/)
