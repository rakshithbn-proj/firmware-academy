"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aiErrorMessage } from "@/lib/ai/errors";
import { drillFeedback } from "@/lib/ai/features";
import { requireSession } from "@/lib/auth/session";
import {
  getDrillAttempt,
  saveDrillFeedback,
  saveDrillScores,
  startDrillAttempt,
  startSimulation,
  startSimulationRound,
  submitFollowUps,
  submitMainAnswer,
} from "@/lib/db/queries/interview";
import { MAX_ANSWER_CHARS, MODES } from "@/lib/learning/drills";

const Id = z.coerce.number().int().positive();
const Slug = z.string().regex(/^[a-z0-9-]{1,100}$/);
const Text = z.string().max(MAX_ANSWER_CHARS);
const Answers = z.record(z.string().max(100), Text);
const Scores = z.record(z.string().max(100), z.number().int().min(0).max(2));

export async function startDrillAction(formData: FormData) {
  await requireSession();
  const slug = Slug.parse(formData.get("drill"));
  const mode = z.enum(MODES).parse(formData.get("mode"));
  const id = await startDrillAttempt(slug, mode);
  if (!id) throw new Error("Unknown drill");
  revalidatePath("/interview");
  redirect(`/interview/attempt/${id}`);
}

export async function submitAnswerAction(id: number, answer: string) {
  await requireSession();
  const aid = Id.parse(id);
  await submitMainAnswer(aid, Text.parse(answer));
  revalidatePath(`/interview/attempt/${aid}`);
}

export async function submitFollowUpsAction(id: number, answers: Record<string, string>, confidence: number) {
  await requireSession();
  const aid = Id.parse(id);
  await submitFollowUps(aid, Answers.parse(answers), z.number().int().min(0).max(2).parse(confidence));
  revalidatePath(`/interview/attempt/${aid}`);
  revalidatePath("/interview");
  revalidatePath("/", "layout");
}

export async function saveDrillScoresAction(id: number, selfScores: Record<string, number>, followUpScores: Record<string, number>) {
  await requireSession();
  const aid = Id.parse(id);
  const result = await saveDrillScores(aid, Scores.parse(selfScores), Scores.parse(followUpScores));
  revalidatePath(`/interview/attempt/${aid}`);
  revalidatePath("/interview");
  return result;
}

export type FeedbackState = { error?: string; message?: string };

/** AI rubric feedback on a submitted, non-study attempt (PW-21). */
export async function requestDrillFeedbackAction(_prev: FeedbackState, formData: FormData): Promise<FeedbackState> {
  await requireSession();
  const a = await getDrillAttempt(Id.parse(formData.get("id")));
  if (!a || a.status !== "review" || a.mode === "study") return { error: "Submit the attempt first." };
  if (!a.answer.trim() && a.followUps.every((f) => !a.followUpAnswers[f.id]?.trim()))
    return { error: "There is no answer to give feedback on." };
  try {
    const fb = await drillFeedback({
      title: a.drill.title,
      prompt: a.drill.prompt,
      answer: a.answer,
      rubric: a.drill.rubric,
      followUps: a.followUps.map((f) => ({
        id: f.id,
        question: f.question,
        keyPoints: f.keyPoints,
        answer: a.followUpAnswers[f.id] ?? "",
      })),
    });
    await saveDrillFeedback(a.id, fb);
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
  revalidatePath(`/interview/attempt/${a.id}`);
  return { message: "Feedback ready." };
}

export async function startLoopAction(formData: FormData) {
  await requireSession();
  const id = await startSimulation(Slug.parse(formData.get("role")));
  revalidatePath("/interview");
  redirect(`/interview/loop/${id}`);
}

export async function startRoundAction(formData: FormData) {
  await requireSession();
  const id = await startSimulationRound(Id.parse(formData.get("loop")), Slug.parse(formData.get("drill")));
  if (!id) throw new Error("Unknown round");
  redirect(`/interview/attempt/${id}`);
}
