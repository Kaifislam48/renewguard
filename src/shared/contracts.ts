import { z } from "zod";

export const currencySchema = z.enum(["USD","EUR","GBP","INR","SGD","AUD","CAD","JPY","KWD"]);
export const cycleSchema = z.enum(["monthly","quarterly","annual"]);
export const statusSchema = z.enum(["pending","reviewed","archived"]);
export const dateSchema = z.iso.date().refine(value => value >= "1000-01-01", "Year must be at least 1000");
const text = (length: number) => z.string().trim().min(1).max(length);
const terms = z.strictObject({
  vendorName: text(160),
  title: text(240),
  description: text(4000).nullable(),
  amountMinor: z.int().min(0).max(100_000_000_000).nullable(),
  currency: currencySchema.nullable(),
  billingCycle: cycleSchema.nullable(),
  nextRenewalDate: dateSchema.nullable(),
  noticeDays: z.int().min(0).max(3650).nullable(),
  explicitCancellationDate: dateSchema.nullable(),
  autoRenew: z.boolean().nullable(),
  owner: text(160).nullable(),
  category: text(80).nullable(),
  notes: text(4000).nullable(),
});
export type Terms = z.infer<typeof terms>;
export const termKeys = terms.keyof().options;
export const contractInput = terms.partial().required({ vendorName: true, title: true });
export const createSchema = contractInput.transform(input => {
  const fields = Object.fromEntries(termKeys.map(key => [key, input[key] ?? null]));
  return terms.parse(fields);
});
export const keySchema = z.string().regex(/^[A-Za-z0-9_.:-]{1,128}$/);
export const versionSchema = z.strictObject({ version: z.int().positive() });
export const patchSchema = terms.partial().extend(versionSchema.shape)
  .refine(value => Object.keys(value).length > 1, "Supply changed fields");
const integerParam = (max: number, min: number) => z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(min).max(max));
export const paging = z.strictObject({
  limit: integerParam(100, 1).default(25),
  offset: integerParam(1_000_000, 0).default(0),
});
export const listSchema = paging.extend({
  search: text(160).optional(), reviewStatus: statusSchema.optional(), currency: currencySchema.optional(),
  billingCycle: cycleSchema.optional(), category: text(80).optional(), owner: text(160).optional(),
  source: z.enum(["manual","mcp"]).optional(),
  sort: z.enum(["updatedAt","createdAt","vendorName","title","nextRenewalDate","cancellationDeadline"]).default("updatedAt"),
  direction: z.enum(["asc","desc"]).default("desc"),
});
export const dashboardSchema = paging.extend({ asOf: dateSchema.optional(), days: integerParam(366, 0).default(30) });
export const deadlinesSchema = paging.extend({
  asOf: dateSchema.optional(), from: dateSchema.optional(), to: dateSchema.optional(),
  type: z.enum(["renewal","cancellation"]).optional(), direction: z.enum(["asc","desc"]).default("asc"),
}).refine(q => !q.from || !q.to || q.from <= q.to, "Invalid date range");

export type Page = z.infer<typeof paging>;
export type ListQuery = z.infer<typeof listSchema>;
export type DeadlineQuery = z.infer<typeof deadlinesSchema>;
export type DashboardQuery = z.infer<typeof dashboardSchema>;
export type Source = "manual" | "mcp";
export type Status = z.infer<typeof statusSchema>;
export type Principal = { workspaceId: string; actor: string; source: Source };
