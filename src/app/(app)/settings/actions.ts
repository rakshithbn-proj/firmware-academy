"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { saveStudyProfile } from "@/lib/db/queries/plan";
import { dailyBudgetSchema } from "@/lib/learning/plan";

const profileSchema = z.object({
  role: z.string().regex(/^[a-z0-9-]{1,100}$/),
  minutes: dailyBudgetSchema,
});

export async function saveStudyProfileAction(formData: FormData) {
  await requireSession();
  const { role, minutes } = profileSchema.parse({ role: formData.get("role"), minutes: formData.get("minutes") });
  await saveStudyProfile(role, minutes);
  for (const p of ["/settings", "/plan", "/", "/practice"]) revalidatePath(p);
}
