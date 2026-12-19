"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { safeNext } from "@/lib/auth/redirect";
import { clientIp, isLoginBlocked, recordLoginAttempt } from "@/lib/auth/rate-limit";
import { endSession, startSession } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { env } from "@/lib/env";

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

  const ip = clientIp(await headers());
  if (await isLoginBlocked(db(), ip)) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }

  const ok = await verifyPassword(parsed.data.password, env().APP_PASSWORD_HASH);
  await recordLoginAttempt(db(), ip, ok);
  if (!ok) return { error: "Incorrect password." };

  await startSession();
  redirect(safeNext(parsed.data.next));
}

export async function logout() {
  await endSession();
  redirect("/login");
}
