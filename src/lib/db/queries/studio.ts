import "server-only";
import { requireSession } from "@/lib/auth/session";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { DesignReviewSchema } from "@/lib/ai/schemas";
import { cleanAnswers, cleanScores, type Duration, isDuration, rubricFor, selfScore } from "@/lib/learning/design";
import { cleanDiagram } from "@/lib/learning/diagram";
import { getScenario } from "@/lib/learning/design-scenarios";
import { XP } from "@/lib/learning/streak";
import { db } from "../client";
import { designSessions } from "../schema";
import { recordActivity } from "./progress";

export type DesignReview = z.infer<typeof DesignReviewSchema>;

export async function startDesignSession(scenarioSlug: string, durationMin: number, now = new Date()) {
  await requireSession();
  if (!getScenario(scenarioSlug) || !isDuration(durationMin)) return null;
  const [row] = await db().insert(designSessions).values({ scenarioSlug, durationMin, startedAt: now }).returning({ id: designSessions.id });
  return row.id;
}

export async function getDesignSession(id: number) {
  await requireSession();
  const [row] = await db().select().from(designSessions).where(eq(designSessions.id, id)).limit(1);
  if (!row) return null;
  const scenario = getScenario(row.scenarioSlug);
  if (!scenario || !isDuration(row.durationMin)) return null;
  const duration = row.durationMin as Duration;
  const rubric = rubricFor(scenario, duration);
  let review: DesignReview | null = null;
  if (row.aiFeedback) {
    const parsed = DesignReviewSchema.safeParse(JSON.parse(row.aiFeedback));
    review = parsed.success ? parsed.data : null;
  }
  return { ...row, duration, scenario, rubric, review, score: selfScore(rubric, row.selfScores) };
}

/** Autosave; only while the session is open. Returns false once submitted. */
export async function saveDesignAnswers(id: number, answers: Record<string, unknown>, diagram: string) {
  await requireSession();
  const s = await getDesignSession(id);
  if (!s || s.status !== "in_progress") return false;
  await db()
    .update(designSessions)
    .set({ answers: cleanAnswers(s.duration, answers), diagram: cleanDiagram(diagram) })
    .where(and(eq(designSessions.id, id), eq(designSessions.status, "in_progress")));
  return true;
}

/** Submit once; awards XP the first time. Over-time submissions are accepted and shown as such. */
export async function submitDesignSession(id: number, answers: Record<string, unknown>, diagram: string, now = new Date()) {
  await requireSession();
  const s = await getDesignSession(id);
  if (!s) return false;
  if (s.status === "submitted") return true;
  const updated = await db()
    .update(designSessions)
    .set({ answers: cleanAnswers(s.duration, answers), diagram: cleanDiagram(diagram), status: "submitted", submittedAt: now })
    .where(and(eq(designSessions.id, id), eq(designSessions.status, "in_progress")))
    .returning({ id: designSessions.id });
  if (updated.length) await recordActivity({ xp: XP.designSession }, now);
  return true;
}

export async function saveSelfScores(id: number, scores: Record<string, unknown>) {
  await requireSession();
  const s = await getDesignSession(id);
  if (!s || s.status !== "submitted") return false;
  await db().update(designSessions).set({ selfScores: cleanScores(s.rubric, scores) }).where(eq(designSessions.id, id));
  return true;
}

export async function saveDesignReview(id: number, review: DesignReview) {
  await requireSession();
  await db().update(designSessions).set({ aiFeedback: JSON.stringify(review) }).where(eq(designSessions.id, id));
}

export async function designHistory(limit = 30) {
  await requireSession();
  const rows = await db().select().from(designSessions).orderBy(desc(designSessions.startedAt), desc(designSessions.id)).limit(limit);
  return rows.flatMap((r) => {
    const scenario = getScenario(r.scenarioSlug);
    if (!scenario || !isDuration(r.durationMin)) return [];
    const rubric = rubricFor(scenario, r.durationMin);
    return [
      {
        id: r.id,
        title: scenario.title,
        durationMin: r.durationMin,
        status: r.status,
        startedAt: r.startedAt,
        submittedAt: r.submittedAt,
        score: selfScore(rubric, r.selfScores),
        reviewed: r.aiFeedback !== null,
      },
    ];
  });
}
