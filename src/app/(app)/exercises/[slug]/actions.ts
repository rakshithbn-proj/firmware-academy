"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { aiErrorMessage } from "@/lib/ai/errors";
import { reviewCode } from "@/lib/ai/features";
import { requireSession } from "@/lib/auth/session";
import { getExercise, recordSubmission, runOnRunner, RunnerUnavailableError, saveCodeReview, saveDraft } from "@/lib/db/queries/exercises";

const Slug = z.string().regex(/^[a-z0-9-]{1,100}$/);
const Code = z.string().max(64 * 1024);

export type RunOutcome =
  | { ok: true; status: string; passed: number; total: number; output: string; firstPass: boolean }
  | { ok: false; error: string };

export async function runExerciseAction(slug: string, code: string, sanitize = false): Promise<RunOutcome> {
  await requireSession();
  const ex = await getExercise(Slug.parse(slug));
  if (!ex) return { ok: false, error: "Exercise not found." };
  const source = Code.parse(code);
  try {
    const r = await runOnRunner(source, ex.tests, ex.language, z.boolean().parse(sanitize));
    const { firstPass } = await recordSubmission(ex.id, source, r);
    revalidatePath("/exercises");
    revalidatePath(`/exercises/${ex.slug}`);
    revalidatePath("/practice");
    return { ok: true, ...r, firstPass };
  } catch (err) {
    if (err instanceof RunnerUnavailableError) {
      await saveDraft(ex.id, source);
      return { ok: false, error: `${err.message} Your code was saved.` };
    }
    throw err;
  }
}

export async function saveDraftAction(slug: string, code: string) {
  await requireSession();
  const ex = await getExercise(Slug.parse(slug));
  if (ex) await saveDraft(ex.id, Code.parse(code));
}

export type ReviewState = { error?: string; message?: string };

/** AI review of one of the exercise's recent submissions (PW-21). */
export async function reviewSubmissionAction(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  await requireSession();
  const ex = await getExercise(Slug.parse(formData.get("slug")));
  const id = z.coerce.number().int().positive().parse(formData.get("submission"));
  const sub = ex?.recent.find((s) => s.id === id);
  if (!ex || !sub) return { error: "Run the tests first, then ask for a review." };
  try {
    const review = await reviewCode({
      title: ex.title,
      language: ex.language,
      prompt: ex.promptMd,
      code: sub.code,
      status: sub.status,
      passed: sub.passed,
      total: sub.total,
      output: sub.output,
    });
    await saveCodeReview(sub.id, review);
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
  revalidatePath(`/exercises/${ex.slug}`);
  return { message: "Review ready." };
}
