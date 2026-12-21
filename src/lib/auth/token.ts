// Session token helpers. Pure (no Next.js imports) so proxy.ts, the DAL and tests can share them.
// The token proves the cookie was issued by this server; whether the session is still live (not
// signed out or revoked) is decided by the `auth_session` row named by its `jti` (see session.ts).
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "fa_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const SUBJECT = "owner";
const ISSUER = "firmware-academy";
const SID = /^[\w-]{22,64}$/;

function key(secret: string) {
  return new TextEncoder().encode(secret);
}

/** A new random session id (256 bits, base64url). */
export function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createSessionToken(secret: string, sid: string, now = Date.now()): Promise<string> {
  if (!SID.test(sid)) throw new Error("invalid session id");
  const iat = Math.floor(now / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(SUBJECT)
    .setIssuer(ISSUER)
    .setJti(sid)
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_TTL_SECONDS)
    .sign(key(secret));
}

/** Returns the session id of a well-formed, correctly signed, unexpired token; otherwise null. */
export async function readSessionToken(token: string | undefined, secret: string): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"], issuer: ISSUER, subject: SUBJECT });
    return payload.sub === SUBJECT && typeof payload.jti === "string" && SID.test(payload.jti) ? payload.jti : null;
  } catch {
    return null;
  }
}

/** Signature/expiry check only (proxy.ts, optimistic). Tokens without a session id are rejected. */
export async function verifySessionToken(token: string | undefined, secret: string): Promise<boolean> {
  return (await readSessionToken(token, secret)) !== null;
}
