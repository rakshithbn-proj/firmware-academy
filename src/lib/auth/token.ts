// Session token helpers. Pure (no Next.js imports) so proxy.ts, the DAL and tests can share them.
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "fa_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const SUBJECT = "owner";
const ISSUER = "firmware-academy";

function key(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(secret: string, now = Date.now()): Promise<string> {
  const iat = Math.floor(now / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(SUBJECT)
    .setIssuer(ISSUER)
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_TTL_SECONDS)
    .sign(key(secret));
}

export async function verifySessionToken(token: string | undefined, secret: string): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"], issuer: ISSUER, subject: SUBJECT });
    return payload.sub === SUBJECT;
  } catch {
    return false;
  }
}
