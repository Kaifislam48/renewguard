import type { Readiness } from "../../shared/readiness";
import { checkWorkspaceStorage } from "../repositories/workspaces";

export async function getReadiness(db: D1Database): Promise<Readiness> {
  let database: Readiness["database"] = "ready";
  try {
    await checkWorkspaceStorage(db);
  } catch {
    database = "unavailable";
  }
  return { database, checkedAt: new Date().toISOString() };
}
