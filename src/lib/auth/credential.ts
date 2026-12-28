import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, inTransaction } from "@/lib/db/client";
import { ownerCredential } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { hashPassword, verifyPassword } from "./password";
import { requireSession } from "./session";
import { revokeOtherSessions } from "./session-store";

const ID = 1;

/** The saved credential, unless APP_PASSWORD_HASH changed since: editing app.env stays the emergency reset. */
async function savedCredential() {
  const [row] = await db().select().from(ownerCredential).where(eq(ownerCredential.id, ID));
  return row?.envHash === env().APP_PASSWORD_HASH ? row : null;
}

export async function checkPassword(password: string): Promise<boolean> {
  return verifyPassword(password, (await savedCredential())?.passwordHash ?? env().APP_PASSWORD_HASH);
}

export async function hasRecoveryCode(): Promise<boolean> {
  await requireSession();
  return !!(await savedCredential())?.recoveryHash;
}

/** Codes are shown in groups; accept them with any spacing, dashes or case. */
const normalise = (code: string) => code.toLowerCase().replace(/[^0-9a-f]/g, "");

/** Replaces any earlier code. Null when the current password is wrong. The code itself is never stored. */
export async function createRecoveryCode(currentPassword: string): Promise<string | null> {
  await requireSession();
  if (!(await checkPassword(currentPassword))) return null;
  const code = randomBytes(16).toString("hex");
  const values = {
    passwordHash: (await savedCredential())?.passwordHash ?? null,
    recoveryHash: await hashPassword(code),
    envHash: env().APP_PASSWORD_HASH,
  };
  await db().insert(ownerCredential).values({ id: ID, ...values }).onConflictDoUpdate({ target: ownerCredential.id, set: values });
  return code.match(/.{4}/g)!.join("-");
}

/** Sets a new password, uses up the code and signs out every device. False when the code is wrong. */
export async function resetPassword(code: string, newPassword: string): Promise<boolean> {
  const recoveryHash = (await savedCredential())?.recoveryHash;
  if (!recoveryHash || !(await verifyPassword(normalise(code), recoveryHash))) return false;
  const passwordHash = await hashPassword(newPassword);
  return inTransaction(async () => {
    // Matching the verified hash makes the code single-use even for two simultaneous requests.
    const updated = await db()
      .update(ownerCredential)
      .set({ passwordHash, recoveryHash: null })
      .where(eq(ownerCredential.recoveryHash, recoveryHash))
      .returning({ id: ownerCredential.id });
    if (updated.length === 0) return false;
    await revokeOtherSessions(db(), null);
    return true;
  });
}
