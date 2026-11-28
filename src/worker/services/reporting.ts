import type { DashboardQuery, DeadlineQuery, Principal } from "../../shared/contracts";
import { dashboardRows, deadlineRows } from "../repositories/reporting";
import { daysRemaining, todayUtc, urgency } from "./calendar";
import { contractColumns, deadlineColumns, exportRows, riskRows, type RiskGroup } from "../repositories/reporting";

export async function renewalRisks(db: D1Database, who: Principal, group: RiskGroup, limit: number, offset: number) {
  const asOf = todayUtc();
  const { rows, total } = await riskRows(db, who.workspaceId, group, limit, offset);
  const data = rows.map(row => {
    const date = row.cancellationDeadline ?? row.nextRenewalDate;
    const days = daysRemaining(date ? String(date) : null, asOf);
    const band = urgency(days);
    const priority = band === "due_today" || band === "urgent" ? "critical" : band === "later" ? "normal" : band;
    return { ...row, date, priority, daysRemaining: days, type: row.cancellationDeadline ? "Cancellation deadline" : "Renewal reminder" };
  });
  return { asOf, data, page: { limit, offset, total } };
}

export function csvCell(value: unknown) {
  let cell = String(value ?? "");
  if (typeof value === "string" && /^(?:[\t\r\n]|[\s\u0000-\u001f\uFEFF]*[=+@\-＝＋－＠])/u.test(cell)) cell = "'" + cell;
  return '"' + cell.replaceAll('"', '""') + '"';
}
export async function exportCsv(db: D1Database, who: Principal, kind: "contracts" | "deadlines") {
  const columns = kind === "contracts" ? contractColumns : deadlineColumns;
  const rows = await exportRows(db, who.workspaceId, kind);
  return [columns, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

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
