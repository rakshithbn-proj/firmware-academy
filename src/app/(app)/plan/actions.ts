"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { setDailyMinutes, startPlan } from "@/lib/db/queries/plan";
import { DAILY_BUDGET_OPTIONS, type DailyBudget } from "@/lib/learning/plan";

export async function startPlanAction(formData: FormData) {
  await requireSession();
  await startPlan(
    z
      .string()
      .regex(/^[a-z0-9-]{1,100}$/)
      .parse(formData.get("role")),
  );
  revalidatePath("/plan");
  revalidatePath("/practice");
}

const budgetSchema = z.coerce
  .number()
  .int()
  .refine((n): n is DailyBudget => (DAILY_BUDGET_OPTIONS as readonly number[]).includes(n));

export async function setDailyMinutesAction(formData: FormData) {
  await requireSession();
  await setDailyMinutes(budgetSchema.parse(formData.get("minutes")) as DailyBudget);
  revalidatePath("/plan");
  revalidatePath("/");
}
