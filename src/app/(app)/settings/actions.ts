"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createRecoveryCode } from "@/lib/auth/credential";
import { clientIp, markLoginSucceeded, startLoginAttempt } from "@/lib/auth/rate-limit";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { resetStudyProfile, saveStudyProfile } from "@/lib/db/queries/plan";
import { dailyBudgetSchema } from "@/lib/learning/plan";

const profileSchema = z.object({
  role: z.string().regex(/^[a-z0-9-]{1,100}$/),
  minutes: dailyBudgetSchema,
});

const PROFILE_PAGES = ["/settings", "/plan", "/", "/practice"];

export async function saveStudyProfileAction(formData: FormData) {
  await requireSession();
  const { role, minutes } = profileSchema.parse({ role: formData.get("role"), minutes: formData.get("minutes") });
  await saveStudyProfile(role, minutes);
  for (const p of PROFILE_PAGES) revalidatePath(p);
}

export async function resetStudyProfileAction() {
  await requireSession();
  await resetStudyProfile();
  for (const p of PROFILE_PAGES) revalidatePath(p);
}

export type RecoveryState = { code?: string; error?: string };

export async function createRecoveryCodeAction(_prev: RecoveryState, formData: FormData): Promise<RecoveryState> {
  await requireSession();
  const parsed = z.string().min(1).max(512).safeParse(formData.get("password"));
  if (!parsed.success) return { error: "Enter your current password." };

  const attempt = await startLoginAttempt(db(), clientIp(await headers()));
  if (attempt === null) return { error: "Too many failed attempts. Try again in 15 minutes." };
  const code = await createRecoveryCode(parsed.data);
  if (!code) return { error: "Incorrect password." };
  await markLoginSucceeded(db(), attempt);

  revalidatePath("/settings");
  return { code };
}
