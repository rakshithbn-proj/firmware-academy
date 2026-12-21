import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { env } from "@/lib/env";
import {
  createSessionRow,
  findLiveSession,
  listLiveSessions,
  revokeOtherSessions,
  revokeSession,
  type SessionRow,
} from "./session-store";
import { createSessionToken, readSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from "./token";

function cookieSecure(): boolean {
  const e = env();
  return e.NODE_ENV === "production" && !e.INSECURE_COOKIES;
}

export async function startSession(userAgent: string | null = null) {
  const sid = await createSessionRow(db(), userAgent);
  const token = await createSessionToken(env().SESSION_SECRET, sid);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/**
 * The live session for this request, or null. Checks the cookie's signature and expiry, then the
 * `auth_session` row (not revoked, not expired). Memoised per request with React `cache`.
 */
export const currentSession = cache(async (): Promise<SessionRow | null> => {
  const sid = await readSessionToken((await cookies()).get(SESSION_COOKIE)?.value, env().SESSION_SECRET);
  if (!sid) return null;
  return findLiveSession(db(), sid);
});

/** Signs this device out: revokes its session server-side, then drops the cookie. */
export async function endSession() {
  const s = await currentSession();
  if (s) await revokeSession(db(), s.id);
  (await cookies()).delete(SESSION_COOKIE);
}

export async function hasValidSession(): Promise<boolean> {
  return (await currentSession()) !== null;
}

/**
 * Data Access Layer gate. Every query in `src/lib/db/queries/**`, every protected page, Server Action
 * and Route Handler calls this (directly or through a query). proxy.ts is only an optimistic
 * redirect; this is the authoritative check. Throws Next's redirect to /login without a live session.
 */
export async function requireSession(): Promise<SessionRow> {
  const s = await currentSession();
  if (!s) redirect("/login");
  return s;
}

/** Route-handler variant: returns a 401 response instead of redirecting. */
export async function unauthorizedResponse(): Promise<Response | null> {
  if (await hasValidSession()) return null;
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

/** Sessions for the settings page (requires a session). */
export async function activeSessions(): Promise<{ current: string; sessions: SessionRow[] }> {
  const me = await requireSession();
  return { current: me.id, sessions: await listLiveSessions(db()) };
}

/** "Sign out other devices". Returns the number of sessions revoked. */
export async function endOtherSessions(): Promise<number> {
  const me = await requireSession();
  return revokeOtherSessions(db(), me.id);
}
