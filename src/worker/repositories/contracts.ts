import { termKeys, type ListQuery, type Page, type Principal, type Source, type Status, type Terms } from "../../shared/contracts";

export type ContractRow = Omit<Terms, "autoRenew"> & {
  autoRenew: 0 | 1 | null; id: string; version: number; source: Source; reviewStatus: Status;
  createdAt: string; updatedAt: string; annualizedMinor: number | null; cancellationDeadline: string | null;
};
const columns = ["id", ...termKeys, "version", "source", "reviewStatus", "createdAt", "updatedAt", "annualizedMinor", "cancellationDeadline"].join(", ");
export type Changes = Record<string, { before: unknown; after: unknown }>;
type EventType = "created" | "edited" | "reviewed" | "archived";

function sqlValue(value: Terms[keyof Terms]) {
  return typeof value === "boolean" ? Number(value) : value;
}

function eventInsert(db: D1Database, who: Principal, id: string, mutation: string, type: EventType, changes: Changes) {
  // Only the winning mutation's marker matches, including concurrent creates and stale edits.
  return db.prepare(`INSERT INTO contract_events (id, workspaceId, contractId, type, actor, source, version, changes, createdAt)
    SELECT ?, workspaceId, id, ?, ?, ?, version, ?, updatedAt FROM contracts
    WHERE workspaceId = ? AND id = ? AND mutationId = ?`)
    .bind(mutation, type, who.actor, who.source, JSON.stringify(changes), who.workspaceId, id, mutation);
}

export function lookup(db: D1Database, workspace: string, id: string) {
  return db.prepare(`SELECT ${columns} FROM contracts WHERE workspaceId = ? AND id = ?`).bind(workspace, id).first<ContractRow>();
}

export async function insertContract(db: D1Database, who: Principal, terms: Terms, key: string, hash: string, changes: Changes) {
  const id = crypto.randomUUID();
  const mutation = crypto.randomUUID();
  const now = new Date().toISOString();
  const fields = [...termKeys, "workspaceId","id","source","idempotencyKey","fingerprint","mutationId","createdAt","updatedAt"];
  const values = [...termKeys.map(k => sqlValue(terms[k])), who.workspaceId, id, who.source, key, hash, mutation, now, now];
  const [,,read] = await db.batch<ContractRow & { fingerprint: string }>([
    db.prepare(`INSERT INTO contracts (${fields.join(", ")}) VALUES (${fields.map(() => "?").join(", ")})
      ON CONFLICT(workspaceId, idempotencyKey) DO NOTHING`).bind(...values),
    eventInsert(db, who, id, mutation, "created", changes),
    db.prepare(`SELECT ${columns}, fingerprint FROM contracts WHERE workspaceId = ? AND idempotencyKey = ?`).bind(who.workspaceId, key),
  ]);
  const { fingerprint, ...row } = read!.results[0]!;
  return { row, fingerprint, created: row.id === id };
}

export async function updateContract(db: D1Database, who: Principal, current: ContractRow, next: Terms, status: Status, type: EventType, changes: Changes) {
  const mutation = crypto.randomUUID();
  const [write,,read] = await db.batch<ContractRow>([
    db.prepare(`UPDATE contracts SET ${termKeys.map(k => k + " = ?").join(", ")}, reviewStatus = ?, updatedAt = ?,
      mutationId = ?, version = version + 1 WHERE workspaceId = ? AND id = ? AND version = ?`)
      .bind(...termKeys.map(k => sqlValue(next[k])), status, new Date().toISOString(), mutation, who.workspaceId, current.id, current.version),
    eventInsert(db, who, current.id, mutation, type, changes),
    db.prepare(`SELECT ${columns} FROM contracts WHERE workspaceId = ? AND id = ?`).bind(who.workspaceId, current.id),
  ]);
  return write!.meta.changes === 1 ? read!.results[0]! : null;
}

export async function listContracts(db: D1Database, workspace: string, q: ListQuery) {
  const filters = ["workspaceId = ?"];
  const values: string[] = [workspace];
  for (const field of ["reviewStatus","currency","billingCycle","category","owner","source"] as const) {
    if (q[field]) { filters.push(field + " = ?"); values.push(q[field]!); }
  }
  if (!q.reviewStatus) filters.push("reviewStatus <> 'archived'");
  if (q.search) {
    filters.push("(instr(lower(vendorName), lower(?)) > 0 OR instr(lower(title), lower(?)) > 0)");
    values.push(q.search, q.search);
  }
  const where = filters.join(" AND ");
  const [count, rows] = await db.batch<ContractRow & { total: number }>([
    db.prepare(`SELECT count(*) AS total FROM contracts WHERE ${where}`).bind(...values),
    db.prepare(`SELECT ${columns} FROM contracts WHERE ${where} ORDER BY ${q.sort} COLLATE NOCASE ${q.direction} NULLS LAST, id LIMIT ? OFFSET ?`)
      .bind(...values, q.limit, q.offset),
  ]);
  return { total: Number(count!.results[0]!.total), rows: rows!.results };
}

export async function listEvents(db: D1Database, workspace: string, id: string, throughVersion: number, page: Page) {
  const result = await db.prepare(`SELECT id, contractId, version, type, source, actor, changes, createdAt
    FROM contract_events WHERE workspaceId = ? AND contractId = ? AND version <= ? ORDER BY version DESC LIMIT ? OFFSET ?`)
    .bind(workspace, id, throughVersion, page.limit, page.offset).all<{ changes: string }>();
  return result.results.map(row => ({ ...row, changes: JSON.parse(row.changes) as Changes }));
}
export async function workspaceEvents(db: D1Database, workspace: string, limit: number, offset: number) {
  const [count, rows] = await db.batch([
    db.prepare("SELECT count(*) total FROM contract_events WHERE workspaceId=?").bind(workspace),
    db.prepare(`SELECT e.id,e.contractId,e.type,e.actor,e.source,e.createdAt,c.title FROM contract_events e
      JOIN contracts c ON c.workspaceId=e.workspaceId AND c.id=e.contractId WHERE e.workspaceId=?
      ORDER BY e.createdAt DESC,e.version DESC,e.id LIMIT ? OFFSET ?`).bind(workspace,limit,offset),
  ]);
  return {data:rows!.results,page:{limit,offset,total:(count!.results[0] as {total:number}).total}};
}
