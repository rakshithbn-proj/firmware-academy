"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aiErrorMessage } from "@/lib/ai/errors";
import { reviewDesign } from "@/lib/ai/features";
import { requireSession } from "@/lib/auth/session";
import {
  getDesignSession,
  saveDesignAnswers,
  saveDesignReview,
  saveSelfScores,
  startDesignSession,
  submitDesignSession,
} from "@/lib/db/queries/studio";
import { SECTION_TITLES, SESSION_PLANS } from "@/lib/learning/design";
import { MAX_DIAGRAM_CHARS } from "@/lib/learning/diagram";

const Id = z.coerce.number().int().positive();
const Answers = z.record(z.string(), z.string().max(20_000));
const DiagramText = z.string().max(MAX_DIAGRAM_CHARS);
const Scores = z.record(z.string(), z.number().int().min(0).max(2));

export async function startSessionAction(formData: FormData) {
  await requireSession();
  const slug = z.string().regex(/^[a-z0-9-]{1,100}$/).parse(formData.get("scenario"));
  const duration = z.coerce.number().int().parse(formData.get("duration"));
  const id = await startDesignSession(slug, duration);
  if (!id) throw new Error("Unknown scenario or duration");
  revalidatePath("/studio");
  redirect(`/studio/${id}`);
}

export async function saveAnswersAction(id: number, answers: Record<string, string>, diagram: string) {
  await requireSession();
  return saveDesignAnswers(Id.parse(id), Answers.parse(answers), DiagramText.parse(diagram));
}

export async function submitSessionAction(id: number, answers: Record<string, string>, diagram: string) {
  await requireSession();
  const sid = Id.parse(id);
  await submitDesignSession(sid, Answers.parse(answers), DiagramText.parse(diagram));
  revalidatePath("/studio");
  revalidatePath(`/studio/${sid}`);
  revalidatePath("/", "layout");
}

export async function saveScoresAction(id: number, scores: Record<string, number>) {
  await requireSession();
  const sid = Id.parse(id);
  const ok = await saveSelfScores(sid, Scores.parse(scores));
  revalidatePath(`/studio/${sid}`);
  revalidatePath("/studio");
  return ok;
}

export type ReviewState = { error?: string; message?: string };

export async function requestReviewAction(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  await requireSession();
  const s = await getDesignSession(Id.parse(formData.get("id")));
  if (!s || s.status !== "submitted") return { error: "Submit the session first." };
  try {
    const review = await reviewDesign({
      title: s.scenario.title,
      brief: s.scenario.brief,
      givens: s.scenario.givens,
      durationMin: s.duration,
      sections: SESSION_PLANS[s.duration].sections.map(({ id }) => ({ id, title: SECTION_TITLES[id], answer: s.answers[id] ?? "" })),
      diagram: s.diagram,
      rubric: s.rubric,
    });
    await saveDesignReview(s.id, review);
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
  revalidatePath(`/studio/${s.id}`);
  return { message: "Review ready." };
}
