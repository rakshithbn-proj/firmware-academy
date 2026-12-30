import { and, count, eq, gte, lt } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { loginAttempts } from "@/lib/db/schema";

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = PostgresJsDatabase<any>;

/**
 * Call before checking a password or code. Returns null when this IP has too many failures; otherwise the
 * attempt's id, for `markLoginSucceeded`. The attempt is stored as failed first and counted after, so guesses
 * sent at the same time count each other. Don't call it inside a transaction: other requests must see the row.
 */
export async function startLoginAttempt(db: AnyDb, ip: string, now = new Date()): Promise<number | null> {
  const [attempt] = await db.insert(loginAttempts).values({ ip, success: false, createdAt: now }).returning({ id: loginAttempts.id });
  // Housekeeping: keep the table tiny.
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000)));
  const since = new Date(now.getTime() - WINDOW_MS);
  const [{ n }] = await db
    .select({ n: count() })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.ip, ip), eq(loginAttempts.success, false), gte(loginAttempts.createdAt, since)));
  if (n <= MAX_FAILURES) return attempt.id;
  await db.delete(loginAttempts).where(eq(loginAttempts.id, attempt.id)); // a refused try doesn't make the block longer
  return null;
}

export async function markLoginSucceeded(db: AnyDb, id: number) {
  await db.update(loginAttempts).set({ success: true }).where(eq(loginAttempts.id, id));
}

/** Client IP behind Traefik (it overwrites X-Real-Ip / X-Forwarded-For from untrusted clients). */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "unknown";
}
