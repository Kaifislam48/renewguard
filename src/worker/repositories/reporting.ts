import type { DashboardQuery, DeadlineQuery } from "../../shared/contracts";

const active = "workspaceId = ? AND reviewStatus <> 'archived'";

// Two integer sums keep SQLite and JS exact even when the total exceeds 2^53.
function sumParts(expression: string, prefix: string) {
  return `CAST(sum((${expression}) / 1000000) AS TEXT) AS ${prefix}High,
    CAST(sum((${expression}) % 1000000) AS TEXT) AS ${prefix}Low`;
}

export async function dashboardRows(db: D1Database, workspace: string, asOf: string, until: string, q: DashboardQuery) {
  const upcoming = "nextRenewalDate BETWEEN ? AND ?";
  const exposure = "CASE WHEN " + upcoming + " THEN amountMinor END";
  const [summary, currencies, categories] = await db.batch<Record<string, string | number | null>>([
    db.prepare(`SELECT count(*) AS activeContracts,
      count(*) FILTER (WHERE reviewStatus = 'pending') AS pendingReview,
      count(*) FILTER (WHERE ${upcoming}) AS upcomingRenewals,
      count(*) FILTER (WHERE cancellationDeadline < ?) AS overdueCancellations,
      count(*) FILTER (WHERE annualizedMinor IS NULL) AS unpricedCommitments,
      count(*) FILTER (WHERE ${upcoming} AND annualizedMinor IS NULL) AS unpricedUpcoming
      FROM contracts WHERE ${active}`).bind(asOf, until, asOf, asOf, until, workspace),
    db.prepare(`SELECT currency, ${sumParts("annualizedMinor", "annual")}, ${sumParts(exposure, "exposure")}
      FROM contracts WHERE ${active} AND annualizedMinor IS NOT NULL GROUP BY currency ORDER BY currency`)
      .bind(asOf, until, asOf, until, workspace),
    db.prepare(`SELECT currency, category, count(*) AS contractCount, ${sumParts("annualizedMinor", "annual")}
      FROM contracts WHERE ${active} AND annualizedMinor IS NOT NULL GROUP BY currency, category
      ORDER BY currency, category LIMIT ? OFFSET ?`).bind(workspace, q.limit + 1, q.offset),
  ]);
  return { summary: summary!.results[0]!, currencies: currencies!.results, categories: categories!.results };
}

export async function deadlineRows(db: D1Database, workspace: string, q: DeadlineQuery) {
  const columns = { renewal: "nextRenewalDate", cancellation: "cancellationDeadline" };
  const parts: string[] = [];
  const values: string[] = [];
  for (const type of ["renewal","cancellation"] as const) {
    if (q.type && q.type !== type) continue;
    const column = columns[type];
    const filters = [active, column + " IS NOT NULL"];
    values.push(workspace);
    if (q.from) { filters.push(column + " >= ?"); values.push(q.from); }
    if (q.to) { filters.push(column + " <= ?"); values.push(q.to); }
    parts.push(`SELECT id AS contractId, title, vendorName, '${type}' AS type, ${column} AS date
      FROM contracts WHERE ${filters.join(" AND ")}`);
  }
  const query = parts.join(" UNION ALL ");
  const [count, page] = await db.batch<Record<string, string | number | null>>([
    db.prepare(`SELECT count(*) AS total FROM (${query})`).bind(...values),
    db.prepare(`${query} ORDER BY date ${q.direction}, contractId, type LIMIT ? OFFSET ?`).bind(...values, q.limit, q.offset),
  ]);
  return { rows: page!.results, total: Number(count!.results[0]!.total) };
}
