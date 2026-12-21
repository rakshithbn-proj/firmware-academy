"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { setDailyMinutes, startPlan } from "@/lib/db/queries/plan";
import { dailyBudgetSchema } from "@/lib/learning/plan";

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

export async function setDailyMinutesAction(formData: FormData) {
  await requireSession();
  await setDailyMinutes(dailyBudgetSchema.parse(formData.get("minutes")));
  revalidatePath("/plan");
  revalidatePath("/");
}
