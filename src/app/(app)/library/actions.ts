"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { addNote, deleteBookmark, deleteNote } from "@/lib/db/queries/library";

export async function addGeneralNote(formData: FormData) {
  await requireSession();
  const body = z.string().trim().min(1).max(10000).parse(formData.get("body"));
  await addNote(null, body);
  revalidatePath("/library");
}

export async function removeNote(formData: FormData) {
  await requireSession();
  await deleteNote(z.coerce.number().int().positive().parse(formData.get("id")));
  revalidatePath("/library");
}

export async function removeBookmark(formData: FormData) {
  await requireSession();
  await deleteBookmark(z.coerce.number().int().positive().parse(formData.get("id")));
  revalidatePath("/library");
}
