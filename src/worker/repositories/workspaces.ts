export async function checkWorkspaceStorage(db: D1Database): Promise<void> {
  // Resolve the migrated table and columns without reading any customer's records.
  await db.prepare(`SELECT w.id, c.annualizedMinor, e.version, s.expiresAt
    FROM workspaces w
    LEFT JOIN contracts c ON c.workspaceId = w.id
    LEFT JOIN contract_events e ON e.workspaceId = w.id AND e.contractId = c.id
    LEFT JOIN evaluation_sessions s ON s.workspaceId = w.id LIMIT 0`).all();
}
