// Integration tests run query code that calls requireSession() (PW-16). `next/headers` is mocked in
// integration-env.ts with this in-memory cookie jar, so the real DAL check runs against a real
// `auth_session` row: freshDb() signs in, and tests can sign out to prove the guard.
import { createSessionRow } from "@/lib/auth/session-store";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/token";
import type { Database } from "@/lib/db/client";

export const cookieJar = new Map<string, string>();

export const fakeCookies = {
  get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
  set: (name: string, value: string) => void cookieJar.set(name, value),
  delete: (name: string) => void cookieJar.delete(name),
  has: (name: string) => cookieJar.has(name),
};

/** Creates a live session row and puts its signed cookie in the jar. Returns the session id. */
export async function signInForTest(db: Database): Promise<string> {
  const sid = await createSessionRow(db, "vitest");
  cookieJar.set(SESSION_COOKIE, await createSessionToken(process.env.SESSION_SECRET!, sid));
  return sid;
}

export function signOutForTest() {
  cookieJar.clear();
}
