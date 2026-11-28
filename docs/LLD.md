# Backend API and data model

## Evaluation session

Send POST /api/demo/session with JSON {"accessCode":"…"} and the exact configured Origin. A successful login returns 201, a signed HttpOnly cookie and data.csrfToken and data.expiresAt. Use the cookie for protected reads. Send the cookie, Origin and X-CSRF-Token on every protected write, including POST /api/demo/logout. Use application/json for requests with a body. Logout returns 200 and revokes the session in D1.

Production requires HTTPS, a configured APP_ORIGIN and separate Worker secrets DEMO_ACCESS_CODE and SESSION_SECRET. The local origin defaults to http://127.0.0.1:5173. Credentials each require at least 32 characters. See [Security](SECURITY.md).

## Contract endpoints

- POST /api/contracts takes an Idempotency-Key header (1–128 letters, digits, dots, underscores, colons or hyphens). The required JSON strings are vendorName and title. Optional fields are description, amountMinor, currency, billingCycle, nextRenewalDate, noticeDays, explicitCancellationDate, autoRenew, owner, category and notes. Each optional field accepts null for unknown. The response returns 201 for creation or 200 and the current record for an identical retry. A different normalized payload with the same workspace key returns 409.
- GET /api/contracts/:id returns the record, annualizedMinor, cancellationDeadline, daysUntilCancellation, cancellationUrgency and renewalUrgency.
- PATCH /api/contracts/:id requires version and at least one editable field. Omitted fields retain their stored values. Null clears an optional term. Changing identity, description, price, currency, cadence, renewal or cancellation terms returns the contract to pending review. Changes limited to owner, category or notes preserve review.
- POST /api/contracts/:id/review and POST /api/contracts/:id/archive each accept {"version":1}, using the actual current version. Archival is terminal. A stale version or a write to an archived record returns 409. An unchanged patch or review of an already reviewed record preserves the version and history.
- GET /api/contracts/:id/events returns reverse version order, with actor, source, UTC time and before/after changes. The page is bounded at the contract version observed at the start of the read.
- GET /api/contracts supports search (literal substring of vendor or title), reviewStatus, owner, category, source, currency and billingCycle. Default results exclude archived records. Sort by updatedAt (default), vendorName, title, nextRenewalDate or cancellationDeadline. Use direction=asc or desc, with ID as a stable tiebreaker and missing dates last.

Example create body:

~~~json
{"vendorName":"Example Vendor","title":"Support plan","amountMinor":12550,"currency":"USD","billingCycle":"monthly","nextRenewalDate":"2028-03-01","noticeDays":2}
~~~

## Financial overview and calendar

GET /api/dashboard accepts an optional asOf date (default today in UTC) and days (0–366, default 30). Both window endpoints are inclusive. It returns activeContracts, pendingReview, upcomingRenewals, overdueCancellations, unpricedCommitments and unpricedUpcoming. Archives are excluded. An overdue deadline is an active record with a cancellation deadline strictly earlier than asOf. Dates remain as recorded until a human updates the term.

Annualization multiplies the billing-period amount by 12, 4 or 1 for monthly, quarterly or annual billing. Missing amount, currency or cycle excludes the commitment from priced totals. Grouped totals are integer minor units encoded as decimal strings for exact arithmetic. USD 125.50 monthly produces "150600" cents annually. The category breakdown groups by both category and currency and keeps unknown categories null.

Upcoming exposure sums one known billing-period charge per active contract with a recorded renewal in the window, including optional renewals. It estimates spend to review. Contract term duration and the amount legally owed at renewal can differ. Use unpricedUpcoming to identify missing terms. Each currency has its own total. The supported currency exponents are 2 for USD, EUR, GBP, INR, SGD, AUD and CAD, 0 for JPY, and 3 for KWD.

GET /api/deadlines supports inclusive from and to dates, type=renewal or cancellation, asOf and direction. Its default is all recorded active dates in ascending order. Set type=renewal with a future date range to list upcoming renewals, or type=cancellation with to set to yesterday for overdue notices. Each event links to its contract ID and includes signed daysRemaining and urgency. Renewal and cancellation on the same date remain separate events.

The generated cancellation deadline uses an explicit contractual date first, otherwise the renewal date minus the calendar notice days. Unknown operands yield null. For example, 2028-03-01 minus two days is 2028-02-28. Urgency is unknown for missing dates, overdue below zero, due_today at zero, urgent for 1–7 days, upcoming for 8–30 and later thereafter. Calculations use UTC dates.

## Response conventions

### Finance workflows

Authenticated GET /api/risks accepts group=automatic, ordinary or unconfirmed and standard limit/offset pagination. The flag comes from the recorded automatic-renewal term. Active contracts sort by cancellation deadline, falling back to renewal date when absent. Unknown dates sort last. Priority uses the UTC date of the request. Negative remaining days are overdue, 0–7 critical, 8–30 upcoming and later dates normal. The queue recalculates whenever opened.

The review inbox lists pending MCP imports ordered by original import timestamp. The activity feed identifies the source of each event independently from the original contract source.

Authenticated GET /api/exports/contracts downloads every contract including archived records, with amounts in integer minor units. GET /api/exports/deadlines includes both known date types for active contracts. Each CSV is generated from one workspace-scoped D1 query. Unknown values export blank, and potentially executable spreadsheet text is prefixed with an apostrophe before CSV quoting.

Protected operations return data. Lists also return page with limit, offset and total. Use limit=1–100 (default 25) and offset=0–1000000 (default 0). Dashboard pagination applies to category rows and returns categoryPage.hasMore. Currency totals always cover the whole workspace.

Errors include a safe error string. Validation may include field paths. Bad inputs return 400, absent or invalid sessions 401, disallowed origins or CSRF 403, missing workspace records 404, conflicts 409, oversized bodies 413 and unsupported media types 415. Unconfigured login returns 503. GET /api/health retains its public readiness schema and 200/503 status semantics.

## Persistence and concurrency

Migration 0002 adds the evaluation workspace, contracts, contract_events and evaluation_sessions. All reads bind workspace scope. Create uses a workspace-unique key and SHA-256 of canonical normalized terms plus provenance. A parameterized D1 batch writes the contract, inserts its audit event and reads the result atomically. Updates condition on version and stamp the winning row with a fresh mutation UUID. The audit statement matches that marker. Losing writers cannot generate activity for the winning request. Each event version is unique per contract.

The authenticated MCP endpoint exposes five contract tools plus check_readiness. A verified connector key maps to the evaluation workspace and the evaluation-connector actor. The shared creation service records source mcp and pending review. See [MCP setup](MCP_SETUP.md).
