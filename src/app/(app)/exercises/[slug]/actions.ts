"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { getExercise, recordSubmission, runOnRunner, RunnerUnavailableError, saveDraft } from "@/lib/db/queries/exercises";

const Slug = z.string().regex(/^[a-z0-9-]{1,100}$/);
const Code = z.string().max(64 * 1024);

export type RunOutcome =
  | { ok: true; status: string; passed: number; total: number; output: string; firstPass: boolean }
  | { ok: false; error: string };

export async function runExerciseAction(slug: string, code: string): Promise<RunOutcome> {
  await requireSession();
  const ex = await getExercise(Slug.parse(slug));
  if (!ex) return { ok: false, error: "Exercise not found." };
  const source = Code.parse(code);
  try {
    const r = await runOnRunner(source, ex.tests);
    const { firstPass } = await recordSubmission(ex.id, source, r);
    revalidatePath("/exercises");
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
