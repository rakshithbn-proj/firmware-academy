"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { startPlan } from "@/lib/db/queries/plan";

export async function startPlanAction(formData: FormData) {
  await requireSession();
  await startPlan(z.string().regex(/^[a-z0-9-]{1,100}$/).parse(formData.get("role")));
  revalidatePath("/plan");
  revalidatePath("/practice");
}
