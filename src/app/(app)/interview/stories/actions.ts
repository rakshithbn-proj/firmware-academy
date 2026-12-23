"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { createStory, deleteStory, nextQuestion, savePractice, saveStory } from "@/lib/db/queries/stories";
import { COMPETENCY_IDS, MAX_PART, MAX_TITLE, SCOPES, type StoryFields } from "@/lib/learning/stories";

const Id = z.coerce.number().int().positive();
const Competency = z.enum(COMPETENCY_IDS);
const Part = z.string().max(MAX_PART);
const Fields = z.object({
  title: z.string().max(MAX_TITLE),
  scope: z.enum(SCOPES),
  competencies: z.array(Competency).max(COMPETENCY_IDS.length),
  situation: Part,
  task: Part,
  action: Part,
  result: Part,
  learning: Part,
});
const Practice = z.object({
  questionId: z.string().max(60),
  storyId: Id.nullable(),
  seconds: z.number().int().min(0).max(3600),
  scores: z.record(z.string().max(40), z.number().int().min(0).max(2)),
});

export async function createStoryAction(formData: FormData) {
  await requireSession();
  const c = Competency.safeParse(formData.get("competency"));
  const id = await createStory(c.success ? [c.data] : []);
  revalidatePath("/interview/stories");
  redirect(`/interview/stories/${id}`);
}

export async function saveStoryAction(id: number, fields: StoryFields): Promise<boolean> {
  await requireSession();
  const ok = await saveStory(Id.parse(id), Fields.parse(fields));
  revalidatePath("/interview/stories");
  return ok;
}

export async function deleteStoryAction(formData: FormData) {
  await requireSession();
  await deleteStory(Id.parse(formData.get("id")));
  revalidatePath("/interview/stories");
  redirect("/interview/stories");
}

export async function practiseAction(formData: FormData) {
  await requireSession();
  const c = Competency.safeParse(formData.get("competency"));
  const q = await nextQuestion(c.success ? c.data : undefined);
  redirect(`/interview/stories/practice?q=${q.id}`);
}

export async function savePracticeAction(input: z.input<typeof Practice>): Promise<number | null> {
  await requireSession();
  const points = await savePractice(Practice.parse(input));
  revalidatePath("/interview/stories");
  return points;
}
