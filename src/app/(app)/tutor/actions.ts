"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { deleteThread } from "@/lib/db/queries/chat";

export async function deleteThreadAction(formData: FormData) {
  await requireSession();
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  await deleteThread(id);
  redirect("/tutor");
}
