import "server-only";
import { requireSession } from "@/lib/auth/session";
import { and, desc, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import { drills, getDrill } from "@/lib/learning/drill-bank";
import {
  cleanFollowUpAnswers,
  cleanScores,
  MAX_ANSWER_CHARS,
  MAX_CODE_CHARS,
  type Mode,
  pickFollowUps,
  scoreAttempt,
  timeLimitSec,
} from "@/lib/learning/drills";
import { scoreQuiz } from "@/lib/learning/quiz";
import { type AnswerEvidence, type AttemptEvidence, PASS, drillStats, getRole, pickSimulation } from "@/lib/learning/readiness";
import { XP } from "@/lib/learning/streak";
import { db } from "../client";
import { drillAttempts, interviewSimulations, quizAttempts, quizzes } from "../schema";
import { runOnRunner } from "./exercises";
import { recordActivity } from "./progress";
import { DrillFeedbackSchema, type DrillFeedbackOutput } from "@/lib/ai/schemas";

export type DrillAttemptRow = typeof drillAttempts.$inferSelect;

/** Start an attempt. Study mode opens straight on the review (model answer visible, never scored). */
export async function startDrillAttempt(
  slug: string,
  mode: Mode,
  simulationId: number | null = null,
  now = new Date(),
  rand: () => number = Math.random,
) {
  await requireSession();
  const drill = getDrill(slug);
  if (!drill) return null;
  const study = mode === "study";
  const followUpIds = study ? drill.followUps.map((f) => f.id) : pickFollowUps(drill, undefined, rand);
  const [row] = await db()
    .insert(drillAttempts)
    .values({
      drillSlug: slug,
      mode,
      simulationId,
      followUpIds,
      status: study ? "review" : "answering",
      startedAt: now,
      submittedAt: study ? now : null,
    })
    .returning({ id: drillAttempts.id });
  return row.id;
}

export async function getDrillAttempt(id: number) {
  await requireSession();
  const [row] = await db().select().from(drillAttempts).where(eq(drillAttempts.id, id)).limit(1);
  if (!row) return null;
  const drill = getDrill(row.drillSlug);
  if (!drill) return null;
  const followUps = row.followUpIds.flatMap((fid) => drill.followUps.filter((f) => f.id === fid));
  const result = scoreAttempt(drill, row.followUpIds, row.selfScores, row.followUpScores, row.testResult);
  const parsed = row.aiFeedback == null ? null : DrillFeedbackSchema.safeParse(row.aiFeedback);
  const feedback = parsed?.success ? parsed.data : null;
  return { ...row, drill, followUps, result, feedback, limitSec: timeLimitSec(drill, row.mode === "study" ? 0 : followUps.length) };
}

/** Main answer in; reveals the follow-ups. Idempotent once past this step. */
export async function submitMainAnswer(id: number, answer: string, now = new Date(), code = "") {
  await requireSession();
  const a = await getDrillAttempt(id);
  if (!a) return false;
  if (a.status !== "answering") return true;
  await db()
    .update(drillAttempts)
    .set({
      answer: answer.slice(0, MAX_ANSWER_CHARS),
      code: a.drill.code ? code.slice(0, MAX_CODE_CHARS) : "",
      answeredAt: now,
      status: a.followUps.length ? "follow_ups" : "review",
      submittedAt: a.followUps.length ? null : now,
    })
    .where(and(eq(drillAttempts.id, id), eq(drillAttempts.status, "answering")));
  if (!a.followUps.length) await recordActivity({ xp: XP.drillAttempt }, now);
  return true;
}

/** Run a drill's hidden tests on code that is still being written. Nothing is stored. */
export async function tryDrillCode(id: number, code: string) {
  await requireSession();
  const a = await getDrillAttempt(id);
  if (!a?.drill.code || a.status !== "answering") return null;
  return runOnRunner(code, a.drill.code.tests, "c");
}

/**
 * Run the hidden tests on the submitted code and store the result, once. Throws RunnerUnavailableError if the
 * runner can't be reached; the attempt then stays untested and this can be called again until it is scored.
 */
export async function testDrillAttempt(id: number) {
  await requireSession();
  const a = await getDrillAttempt(id);
  if (!a?.drill.code || a.mode === "study" || a.status === "answering" || a.score !== null) return null;
  if (a.testResult) return a.testResult;
  const testResult = await runOnRunner(a.code, a.drill.code.tests, "c");
  await db()
    .update(drillAttempts)
    .set({ testResult })
    .where(and(eq(drillAttempts.id, id), isNull(drillAttempts.testResult), isNull(drillAttempts.score)));
  return testResult;
}

/** Follow-up answers plus the confidence rating; opens the review and awards XP once. */
export async function submitFollowUps(id: number, answers: Record<string, unknown>, confidence: number, now = new Date()) {
  await requireSession();
  const a = await getDrillAttempt(id);
  if (!a) return false;
  if (a.status === "review") return true;
  if (a.status !== "follow_ups") return false;
  const updated = await db()
    .update(drillAttempts)
    .set({ followUpAnswers: cleanFollowUpAnswers(a.followUpIds, answers), confidence, status: "review", submittedAt: now })
    .where(and(eq(drillAttempts.id, id), eq(drillAttempts.status, "follow_ups")))
    .returning({ id: drillAttempts.id });
  if (updated.length) await recordActivity({ xp: XP.drillAttempt }, now);
  return true;
}

/** Self-assessment; freezes the combined score once every item is rated. Study attempts are never scored. */
export async function saveDrillScores(id: number, selfScores: Record<string, unknown>, followUpScores: Record<string, unknown>) {
  await requireSession();
  const a = await getDrillAttempt(id);
  if (!a || a.status !== "review" || a.mode === "study") return null;
  const self = cleanScores(
    a.drill.rubric.map((r) => r.id),
    selfScores,
  );
  const fu = cleanScores(a.followUpIds, followUpScores);
  const result = scoreAttempt(a.drill, a.followUpIds, self, fu, a.testResult);
  await db().update(drillAttempts).set({ selfScores: self, followUpScores: fu, score: result.overall }).where(eq(drillAttempts.id, id));
  return result;
}

/** Store AI rubric feedback (PW-21). Suggestions only: it never changes the self-scores or the score. */
export async function saveDrillFeedback(id: number, feedback: DrillFeedbackOutput) {
  await requireSession();
  await db().update(drillAttempts).set({ aiFeedback: feedback }).where(eq(drillAttempts.id, id));
}

export async function drillHistory(limit = 20) {
  await requireSession();
  const rows = await db().select().from(drillAttempts).orderBy(desc(drillAttempts.startedAt), desc(drillAttempts.id)).limit(limit);
  return rows.flatMap((r) => {
    const d = getDrill(r.drillSlug);
    return d
      ? [{ id: r.id, title: d.title, category: d.category, mode: r.mode, status: r.status, score: r.score, tests: r.testResult, startedAt: r.startedAt }]
      : [];
  });
}

const EVIDENCE_DAYS = 180;

/** Scored drill attempts as readiness evidence. */
export async function attemptEvidence(now = new Date()): Promise<AttemptEvidence[]> {
  await requireSession();
  const since = new Date(now.getTime() - EVIDENCE_DAYS * 86_400_000);
  const rows = await db()
    .select()
    .from(drillAttempts)
    .where(and(isNotNull(drillAttempts.score), gte(drillAttempts.startedAt, since)));
  return rows.flatMap((r) => {
    const d = getDrill(r.drillSlug);
    if (!d) return [];
    const end = r.submittedAt ?? r.updatedAt;
    return [
      {
        drillSlug: r.drillSlug,
        mode: r.mode,
        startedAt: r.startedAt,
        durationSec: Math.round((end.getTime() - r.startedAt.getTime()) / 1000),
        limitSec: timeLimitSec(d, r.followUpIds.length),
        score: r.score,
        confidence: r.confidence,
      },
    ];
  });
}

/** Quiz answers given with a confidence rating, plus rated drill attempts, for calibration. */
export async function answerEvidence(now = new Date()): Promise<AnswerEvidence[]> {
  await requireSession();
  const since = new Date(now.getTime() - EVIDENCE_DAYS * 86_400_000);
  const rows = await db()
    .select({
      answers: quizAttempts.answers,
      confidence: quizAttempts.confidence,
      at: quizAttempts.createdAt,
      questions: quizzes.questions,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(and(isNotNull(quizAttempts.confidence), gte(quizAttempts.createdAt, since)));
  const out: AnswerEvidence[] = [];
  for (const r of rows) {
    const result = scoreQuiz(r.questions, r.answers);
    result.perQuestion.forEach((p, i) => {
      const c = r.confidence?.[i];
      if (c === 0 || c === 1 || c === 2) out.push({ correct: p.correct, confidence: c, at: r.at });
    });
  }
  for (const a of await attemptEvidence(now)) {
    if (a.confidence === 0 || a.confidence === 1 || a.confidence === 2)
      out.push({ correct: (a.score ?? 0) >= PASS, confidence: a.confidence, at: a.startedAt });
  }
  return out;
}

export async function startSimulation(roleSlug: string, now = new Date(), rand: () => number = Math.random) {
  await requireSession();
  const role = getRole(roleSlug);
  const stats = drillStats(await attemptEvidence(now), now);
  const slugs = pickSimulation(role, drills, stats, now, rand);
  const [row] = await db()
    .insert(interviewSimulations)
    .values({ role: role.slug, drillSlugs: slugs, startedAt: now })
    .returning({ id: interviewSimulations.id });
  return row.id;
}

export async function getSimulation(id: number) {
  await requireSession();
  const [sim] = await db().select().from(interviewSimulations).where(eq(interviewSimulations.id, id)).limit(1);
  if (!sim) return null;
  const attempts = await db().select().from(drillAttempts).where(eq(drillAttempts.simulationId, id)).orderBy(drillAttempts.id);
  const rounds = sim.drillSlugs.flatMap((slug) => {
    const drill = getDrill(slug);
    if (!drill) return [];
    const attempt = attempts.filter((a) => a.drillSlug === slug).at(-1) ?? null;
    return [{ drill, attempt: attempt ? { id: attempt.id, status: attempt.status, score: attempt.score } : null }];
  });
  const scored = rounds.filter((r) => r.attempt?.score != null);
  const mean =
    scored.length === rounds.length && rounds.length ? scored.reduce((s, r) => s + (r.attempt!.score as number), 0) / rounds.length : null;
  return { ...sim, role: getRole(sim.role), rounds, mean };
}

/** Start the simulation's round for `slug` (timed), or return the attempt already started. */
export async function startSimulationRound(simulationId: number, slug: string, now = new Date()) {
  await requireSession();
  const sim = await getSimulation(simulationId);
  if (!sim) return null;
  const round = sim.rounds.find((r) => r.drill.slug === slug);
  if (!round) return null;
  if (round.attempt) return round.attempt.id;
  return startDrillAttempt(slug, "timed", simulationId, now);
}

export async function recentSimulations(limit = 5) {
  await requireSession();
  const sims = await db()
    .select()
    .from(interviewSimulations)
    .orderBy(desc(interviewSimulations.startedAt), desc(interviewSimulations.id))
    .limit(limit);
  if (!sims.length) return [];
  const attempts = await db()
    .select({ simulationId: drillAttempts.simulationId, score: drillAttempts.score })
    .from(drillAttempts)
    .where(
      inArray(
        drillAttempts.simulationId,
        sims.map((s) => s.id),
      ),
    );
  return sims.map((s) => {
    const mine = attempts.filter((a) => a.simulationId === s.id);
    const done = mine.filter((a) => a.score !== null).length;
    return { id: s.id, role: getRole(s.role).title, rounds: s.drillSlugs.length, done, startedAt: s.startedAt };
  });
}
