import "server-only";
import { and, desc, eq, gt, isNull, lt, ne, or, sql } from "drizzle-orm";
import type { Database } from "@/lib/db/client";
import { authSessions } from "@/lib/db/schema";
import { newSessionId, SESSION_TTL_SECONDS } from "./token";

/** lastSeenAt is refreshed at most this often, so reads don't turn into a write per request. */
const TOUCH_INTERVAL_MS = 10 * 60 * 1000;

export type SessionRow = typeof authSessions.$inferSelect;

export async function createSessionRow(db: Database, userAgent: string | null, now = new Date()): Promise<string> {
  const id = newSessionId();
  await db.insert(authSessions).values({
    id,
    userAgent: userAgent?.slice(0, 300) ?? null,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + SESSION_TTL_SECONDS * 1000),
  });
  // Housekeeping: drop rows that expired or were revoked more than 30 days ago.
  const cutoff = new Date(now.getTime() - SESSION_TTL_SECONDS * 1000);
  await db.delete(authSessions).where(or(lt(authSessions.expiresAt, cutoff), lt(authSessions.revokedAt, cutoff)));
  return id;
}

/** The live session with this id, or null if it is unknown, revoked or expired. */
export async function findLiveSession(db: Database, id: string, now = new Date()): Promise<SessionRow | null> {
  const [row] = await db
    .select()
    .from(authSessions)
    .where(and(eq(authSessions.id, id), isNull(authSessions.revokedAt), gt(authSessions.expiresAt, now)));
  if (!row) return null;
  if (now.getTime() - row.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await db.update(authSessions).set({ lastSeenAt: now }).where(eq(authSessions.id, id));
  }
  return row;
}

export async function revokeSession(db: Database, id: string, now = new Date()) {
  await db.update(authSessions).set({ revokedAt: now }).where(and(eq(authSessions.id, id), isNull(authSessions.revokedAt)));
}

/** Revokes every live session except `keepId` (null: all of them). Returns how many were revoked. */
export async function revokeOtherSessions(db: Database, keepId: string | null, now = new Date()): Promise<number> {
  const rows = await db
    .update(authSessions)
    .set({ revokedAt: now })
    .where(and(keepId === null ? undefined : ne(authSessions.id, keepId), isNull(authSessions.revokedAt), gt(authSessions.expiresAt, now)))
    .returning({ id: authSessions.id });
  return rows.length;
}

export async function listLiveSessions(db: Database, now = new Date()): Promise<SessionRow[]> {
  return db
    .select()
    .from(authSessions)
    .where(and(isNull(authSessions.revokedAt), gt(authSessions.expiresAt, now)))
    .orderBy(desc(authSessions.lastSeenAt), sql`${authSessions.id}`);
}
