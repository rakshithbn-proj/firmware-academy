"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { addCards, deleteCard, reviewCard } from "@/lib/db/queries/flashcards";
import { GRADES } from "@/lib/learning/srs";

export async function reviewCardAction(id: number, grade: string) {
  await requireSession();
  const parsed = z.object({ id: z.number().int().positive(), grade: z.enum(GRADES) }).parse({ id, grade });
  const next = await reviewCard(parsed.id, parsed.grade);
  revalidatePath("/", "layout");
  return next ? { dueAt: next.dueAt.toISOString() } : null;
}

export async function deleteCardAction(id: number) {
  await requireSession();
  await deleteCard(z.number().int().positive().parse(id));
  revalidatePath("/", "layout");
}

export type AddCardState = { error?: string; message?: string };

export async function addCardAction(_prev: AddCardState, formData: FormData): Promise<AddCardState> {
  await requireSession();
  const parsed = z
    .object({ front: z.string().trim().min(1).max(2000), back: z.string().trim().min(1).max(4000) })
    .safeParse({ front: formData.get("front"), back: formData.get("back") });
  if (!parsed.success) return { error: "Both sides are required." };
  await addCards([parsed.data]);
  revalidatePath("/", "layout");
  return { message: "Card added." };
}
