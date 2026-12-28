"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, resetPassword } from "@/lib/auth/credential";
import { safeNext } from "@/lib/auth/redirect";
import { clientIp, isLoginBlocked, recordLoginAttempt } from "@/lib/auth/rate-limit";
import { endOtherSessions, endSession, requireSession, startSession } from "@/lib/auth/session";
import { db } from "@/lib/db/client";

export type LoginState = { error?: string };

const LoginForm = z.object({
  password: z.string().min(1).max(512),
  next: z.string().optional(),
});

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginForm.safeParse({
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { error: "Enter your password." };

  const h = await headers();
  const ip = clientIp(h);
  if (await isLoginBlocked(db(), ip)) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }

  const ok = await checkPassword(parsed.data.password);
  await recordLoginAttempt(db(), ip, ok);
  if (!ok) return { error: "Incorrect password." };

  await startSession(h.get("user-agent"));
  redirect(safeNext(parsed.data.next));
}

const ResetForm = z
  .object({
    code: z.string().min(1).max(100),
    password: z.string().min(8, "Use at least 8 characters.").max(512),
    confirm: z.string(),
  })
  .refine((f) => f.password === f.confirm, "The new passwords don't match.");

export async function resetPasswordAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = ResetForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const h = await headers();
  // Counted apart from sign-in, so failed password guesses don't lock out the reset.
  const key = `reset:${clientIp(h)}`;
  if (await isLoginBlocked(db(), key)) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }

  const ok = await resetPassword(parsed.data.code, parsed.data.password);
  await recordLoginAttempt(db(), key, ok);
  if (!ok) return { error: "Incorrect recovery code." };

  await startSession(h.get("user-agent"));
  redirect("/settings");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

export type RevokeState = { revoked?: number };

/** Settings → "Sign out other devices": revokes every other live session. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the previous state
export async function logoutOtherDevices(_prev: RevokeState): Promise<RevokeState> {
  await requireSession();
  return { revoked: await endOtherSessions() };
}
