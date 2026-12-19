import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS, verifySessionToken } from "./token";

function cookieSecure(): boolean {
  const e = env();
  return e.NODE_ENV === "production" && !e.INSECURE_COOKIES;
}

export async function startSession() {
  const token = await createSessionToken(env().SESSION_SECRET);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function hasValidSession(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token, env().SESSION_SECRET);
}

/**
 * Data Access Layer gate. Call at the top of every protected page, Server Action and Route
 * Handler. proxy.ts is only an optimistic redirect; this is the authoritative check.
 */
export async function requireSession(): Promise<void> {
  if (!(await hasValidSession())) redirect("/login");
}

/** Route-handler variant: returns a 401 response instead of redirecting. */
export async function unauthorizedResponse(): Promise<Response | null> {
  if (await hasValidSession()) return null;
  return Response.json({ error: "unauthorized" }, { status: 401 });
}
