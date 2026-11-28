import { createSchema, keySchema, patchSchema, termKeys, versionSchema, type ListQuery, type Page, type Principal, type Status, type Terms } from "../../shared/contracts";
import { ApiError } from "../errors";
import { workspaceEvents, insertContract, listContracts, listEvents, lookup, updateContract, type Changes, type ContractRow } from "../repositories/contracts";
import { daysRemaining, todayUtc, urgency } from "./calendar";

export function present(row: ContractRow, asOf = todayUtc()) {
  const daysUntilCancellation = daysRemaining(row.cancellationDeadline, asOf);
  return { ...row, autoRenew: row.autoRenew === null ? null : Boolean(row.autoRenew), daysUntilCancellation,
    cancellationUrgency: urgency(daysUntilCancellation), renewalUrgency: urgency(daysRemaining(row.nextRenewalDate, asOf)) };
}

export async function getContract(db: D1Database, who: Principal, id: string) {
  const row = await lookup(db, who.workspaceId, id);
  if (!row) throw new ApiError(404, "Contract not found");
  return row;
}

export async function createContract(db: D1Database, who: Principal, input: unknown, requestKey: unknown) {
  const terms = createSchema.parse(input);
  const key = keySchema.parse(requestKey);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([who.source, terms])));
  const fingerprint = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  const changes: Changes = {};
  for (const name of termKeys) if (terms[name] !== null) changes[name] = { before: null, after: terms[name] };
  changes.reviewStatus = { before: null, after: "pending" };
  const result = await insertContract(db, who, terms, key, fingerprint, changes);
  if (result.fingerprint !== fingerprint) throw new ApiError(409, "Idempotency key already used for different terms");
  return { data: present(result.row), created: result.created };
}

export async function contractsPage(db: D1Database, who: Principal, query: ListQuery) {
  const { total, rows } = await listContracts(db, who.workspaceId, query);
  const asOf = todayUtc();
  return { data: rows.map(row => present(row, asOf)), page: { total, limit: query.limit, offset: query.offset } };
}

const commercial = new Set<keyof Terms>(["vendorName","title","description","amountMinor","currency","billingCycle",
  "nextRenewalDate","noticeDays","explicitCancellationDate","autoRenew"]);

export async function contractHistory(db: D1Database, who: Principal, id: string, page: Page) {
  const row = await getContract(db, who, id);
  const data = await listEvents(db, who.workspaceId, id, row.version, page);
  return { data, page: { ...page, total: row.version } };
}

export async function mutateContract(db: D1Database, who: Principal, id: string,
  action: "edited" | "reviewed" | "archived", input: unknown) {
  const patch = action === "edited" ? patchSchema.parse(input) : undefined;
  const { version } = patch ?? versionSchema.parse(input);
  const row = await getContract(db, who, id);
  if (row.version !== version) throw new ApiError(409, "Contract version changed");
  if (row.reviewStatus === "archived") throw new ApiError(409, "Contract is archived");
  const before = present(row);
  const changes: Changes = {};
  let status: Status = row.reviewStatus;
  const next = { ...before };
  if (patch) {
    for (const key of termKeys) {
      const after = patch[key];
      if (after === undefined || after === before[key]) continue;
      changes[key] = { before: before[key], after };
      Object.assign(next, { [key]: after });
      if (commercial.has(key)) status = "pending";
    }
  } else if (action !== "edited") {
    status = action;
  }
  if (status !== row.reviewStatus) changes.reviewStatus = { before: row.reviewStatus, after: status };
  if (!Object.keys(changes).length) return before;
  const saved = await updateContract(db, who, row, next, status, action, changes);
  if (!saved) throw new ApiError(409, "Contract version changed");
  return present(saved);
}

export function activityPage(db:D1Database, who:Principal, page:Page) {
  return workspaceEvents(db,who.workspaceId,page.limit,page.offset);
}
