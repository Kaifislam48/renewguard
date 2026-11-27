import type { DashboardQuery, DeadlineQuery, Principal } from "../../shared/contracts";
import { dashboardRows, deadlineRows } from "../repositories/reporting";
import { daysRemaining, todayUtc, urgency } from "./calendar";

function exactTotal(row: Record<string, unknown>, prefix: string) {
  const high = BigInt(String(row[prefix + "High"] ?? 0));
  const low = BigInt(String(row[prefix + "Low"] ?? 0));
  return String(high * 1_000_000n + low);
}

export async function dashboard(db: D1Database, who: Principal, q: DashboardQuery) {
  const asOf = q.asOf ?? todayUtc();
  const endTime = Math.min(Date.parse(asOf) + q.days * 86_400_000, Date.parse("9999-12-31"));
  const until = new Date(endTime).toISOString().slice(0, 10);
  const { summary, currencies, categories } = await dashboardRows(db, who.workspaceId, asOf, until, q);
  return { asOf, until, ...summary,
    byCurrency: currencies.map(r => ({ currency: r.currency, annualizedMinor: exactTotal(r, "annual"),
      upcomingExposureMinor: exactTotal(r, "exposure") })),
    byCategory: categories.slice(0, q.limit).map(r => ({ category: r.category, currency: r.currency,
      contractCount: r.contractCount, annualizedMinor: exactTotal(r, "annual") })),
    categoryPage: { limit: q.limit, offset: q.offset, hasMore: categories.length > q.limit },
  };
}

export async function deadlines(db: D1Database, who: Principal, q: DeadlineQuery) {
  const asOf = q.asOf ?? todayUtc();
  const { rows, total } = await deadlineRows(db, who.workspaceId, q);
  const data = rows.map(row => {
    const days = daysRemaining(String(row.date), asOf);
    return { ...row, daysRemaining: days, urgency: urgency(days) };
  });
  return { data, asOf, page: { total, limit: q.limit, offset: q.offset } };
}
