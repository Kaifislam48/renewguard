export type Session = { id: string; workspaceId: string; csrfToken: string; expiresAt: number };

export async function saveSession(db: D1Database, session: Session, now: number) {
  await db.batch([
    db.prepare("DELETE FROM evaluation_sessions WHERE expiresAt <= ?").bind(now),
    db.prepare("INSERT INTO evaluation_sessions (id, workspaceId, csrfToken, expiresAt) VALUES (?, ?, ?, ?)")
      .bind(session.id, session.workspaceId, session.csrfToken, session.expiresAt),
  ]);
}

export function activeSession(db: D1Database, id: string, now: number) {
  return db.prepare("SELECT id, workspaceId, csrfToken, expiresAt FROM evaluation_sessions WHERE id = ? AND expiresAt > ?")
    .bind(id, now).first<Session>();
}

export function revokeSession(db: D1Database, session: Session) {
  return db.prepare("DELETE FROM evaluation_sessions WHERE id = ? AND workspaceId = ?")
    .bind(session.id, session.workspaceId).run();
}
