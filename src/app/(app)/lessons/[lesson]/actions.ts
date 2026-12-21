"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toLessonContext } from "@/lib/ai/context";
import { aiErrorMessage } from "@/lib/ai/errors";
import { generateFlashcards, generateLesson, generateQuiz } from "@/lib/ai/features";
import { requireSession } from "@/lib/auth/session";
import { getLesson } from "@/lib/db/queries/curriculum";
import { addCards, cardsForLesson } from "@/lib/db/queries/flashcards";
import { saveGeneratedContent } from "@/lib/db/queries/lessons";
import { addNote, deleteNote, toggleBookmark } from "@/lib/db/queries/library";
import { markLessonCompleted, markLessonIncomplete } from "@/lib/db/queries/progress";
import { addMissedToDeck, createQuiz, submitAttempt } from "@/lib/db/queries/quizzes";

export type ActionState = { error?: string; message?: string };

const Slug = z.string().regex(/^[a-z0-9-]{1,100}$/);

async function loadLesson(slugInput: unknown) {
  await requireSession();
  const slug = Slug.parse(slugInput);
  const lesson = await getLesson(slug);
  if (!lesson) throw new Error("Lesson not found");
  return lesson;
}

export async function setCompleted(formData: FormData) {
  const lesson = await loadLesson(formData.get("slug"));
  if (formData.get("completed") === "1") await markLessonCompleted(lesson.id);
  else await markLessonIncomplete(lesson.id);
  revalidatePath(`/lessons/${lesson.slug}`);
  revalidatePath("/", "layout");
}

export async function generateLessonContent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const lesson = await loadLesson(formData.get("slug"));
  const regenerate = formData.get("regenerate") === "1";
  if (lesson.contentMd && !regenerate) return {};
  if (lesson.contentSource === "seed") return { error: "Hand-written lessons can't be regenerated." };
  try {
    const md = await generateLesson(toLessonContext(lesson));
    await saveGeneratedContent(lesson.id, md);
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
  revalidatePath(`/lessons/${lesson.slug}`);
  return {};
}

export async function generateQuizAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const lesson = await loadLesson(formData.get("slug"));
  if (!lesson.contentMd) return { error: "Generate the lesson first." };
  let quizId: number;
  try {
    const questions = await generateQuiz(toLessonContext(lesson));
    quizId = (await createQuiz(lesson.id, questions)).id;
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
  redirect(`/lessons/${lesson.slug}/quiz?q=${quizId}`);
}

export async function generateFlashcardsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const lesson = await loadLesson(formData.get("slug"));
  if (!lesson.contentMd) return { error: "Generate the lesson first." };
  try {
    const existing = new Set((await cardsForLesson(lesson.id)).map((c) => c.front.trim().toLowerCase()));
    const cards = (await generateFlashcards(toLessonContext(lesson))).filter(
      (c) => !existing.has(c.front.trim().toLowerCase()),
    );
    await addCards(cards.map((c) => ({ ...c, lessonId: lesson.id })));
    revalidatePath(`/lessons/${lesson.slug}`);
    revalidatePath("/", "layout");
    return { message: cards.length ? `Added ${cards.length} cards to your review deck.` : "No new cards — you already have these." };
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
}

const Answers = z.array(z.number().int().min(-1).max(20)).max(20);
const QuizId = z.number().int().positive();

const Confidence = z.array(z.number().int().min(-1).max(2)).max(20);

export async function submitQuizAction(quizId: number, answers: number[], confidence?: number[]) {
  await requireSession();
  const result = await submitAttempt(QuizId.parse(quizId), Answers.parse(answers), new Date(), confidence ? Confidence.parse(confidence) : undefined);
  if (!result) throw new Error("Quiz not found");
  revalidatePath("/", "layout");
  return result;
}

export async function addMissedToDeckAction(quizId: number, answers: number[]) {
  await requireSession();
  const result = await addMissedToDeck(QuizId.parse(quizId), Answers.parse(answers));
  if (!result) throw new Error("Quiz not found");
  revalidatePath("/", "layout");
  return result;
}

const Anchor = z.string().max(200).regex(/^[\p{Letter}\p{Number}_-]*$/u);

export async function toggleBookmarkAction(slug: string, anchor: string, label: string) {
  const lesson = await loadLesson(slug);
  const on = await toggleBookmark(lesson.id, Anchor.parse(anchor), z.string().trim().min(1).max(300).parse(label));
  revalidatePath("/library");
  return on;
}

export async function addNoteAction(slug: string, body: string) {
  const lesson = await loadLesson(slug);
  const note = await addNote(lesson.id, z.string().trim().min(1).max(10000).parse(body));
  revalidatePath("/library");
  return { id: note.id, body: note.body, updatedAt: note.updatedAt.toISOString() };
}

export async function deleteNoteAction(id: number) {
  await requireSession();
  await deleteNote(z.number().int().positive().parse(id));
  revalidatePath("/library");
}
