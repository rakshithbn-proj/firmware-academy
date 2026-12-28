import { afterAll, beforeEach, expect, it } from "vitest";
import { checkPassword, createRecoveryCode, hasRecoveryCode, resetPassword } from "@/lib/auth/credential";
import { hashPassword } from "@/lib/auth/password";
import { hasValidSession } from "@/lib/auth/session";
import { ownerCredential } from "@/lib/db/schema";
import { env, resetEnvCache } from "@/lib/env";
import { closeDb, db, freshDb } from "../support/db";
import { signOutForTest } from "../support/session";

const originalHash = process.env.APP_PASSWORD_HASH;

afterAll(async () => {
  process.env.APP_PASSWORD_HASH = originalHash;
  resetEnvCache();
  await closeDb();
});
beforeEach(async () => {
  process.env.APP_PASSWORD_HASH = await hashPassword("env-password");
  resetEnvCache();
  await freshDb();
});

it("uses APP_PASSWORD_HASH until a reset", async () => {
  expect(await checkPassword("env-password")).toBe(true);
  expect(await checkPassword("wrong")).toBe(false);
  expect(await hasRecoveryCode()).toBe(false);
  expect(await resetPassword("", "new-password")).toBe(false);
});

it("creates a code only for a signed-in owner who knows the password, and stores no plaintext", async () => {
  expect(await createRecoveryCode("wrong")).toBeNull();
  const code = (await createRecoveryCode("env-password"))!;
  expect(code).toMatch(/^([0-9a-f]{4}-){7}[0-9a-f]{4}$/);
  expect(await hasRecoveryCode()).toBe(true);
  expect(await checkPassword("env-password")).toBe(true);
  expect(JSON.stringify(await db().select().from(ownerCredential))).not.toContain(code.replaceAll("-", ""));
  signOutForTest();
  await expect(createRecoveryCode("env-password")).rejects.toMatchObject({ digest: expect.stringContaining("/login") });
});

it("resets the password once, signs out every device, and replaces the old password", async () => {
  const code = (await createRecoveryCode("env-password"))!;
  expect(await resetPassword("0000-0000", "new-password")).toBe(false);
  expect(await hasValidSession()).toBe(true);

  // The same code sent twice at once: exactly one wins.
  const typed = code.toUpperCase().replaceAll("-", " ");
  const results = await Promise.all([resetPassword(typed, "new-password"), resetPassword(typed, "new-password")]);
  expect(results.sort()).toEqual([false, true]);
  expect(await hasValidSession()).toBe(false);
  expect(await checkPassword("new-password")).toBe(true);
  expect(await checkPassword("env-password")).toBe(false);
  expect(await resetPassword(code, "third-password")).toBe(false);
});

it("a new code replaces the old one and keeps the reset password", async () => {
  const first = (await createRecoveryCode("env-password"))!;
  const second = (await createRecoveryCode("env-password"))!;
  expect(await resetPassword(first, "new-password")).toBe(false);
  expect(await resetPassword(second, "new-password")).toBe(true);
});

it("changing APP_PASSWORD_HASH overrides the reset password and cancels its code", async () => {
  await db().insert(ownerCredential).values({
    id: 1,
    passwordHash: await hashPassword("reset-password"),
    recoveryHash: await hashPassword("abcd"),
    envHash: env().APP_PASSWORD_HASH,
  });
  expect(await checkPassword("reset-password")).toBe(true);
  process.env.APP_PASSWORD_HASH = await hashPassword("emergency-password");
  resetEnvCache();
  expect(await checkPassword("reset-password")).toBe(false);
  expect(await checkPassword("emergency-password")).toBe(true);
  expect(await resetPassword("abcd", "new-password")).toBe(false);
});
