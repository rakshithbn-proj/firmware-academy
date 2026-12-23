import "server-only";
import { CodeReviewSchema, type CodeReviewOutput } from "@/lib/ai/schemas";
import { requireSession } from "@/lib/auth/session";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { env } from "@/lib/env";
import { XP } from "@/lib/learning/streak";
import { db } from "../client";
import { exerciseDrafts, exercises, exerciseSubmissions, lessons, modules, tracks } from "../schema";
import { recordActivity } from "./progress";

export type RunStatus = "passed" | "failed" | "compile_error" | "runtime_error" | "timeout";
export type RunResult = { status: RunStatus; passed: number; total: number; output: string };

export function runnerConfigured() {
  const e = env();
  return Boolean(e.RUNNER_URL && e.RUNNER_TOKEN);
}

export class RunnerUnavailableError extends Error {}

/** Send code to the isolated runner. Never executes anything in the app process. */
export async function runOnRunner(code: string, tests: string, language: "c" | "cpp", sanitize = false): Promise<RunResult> {
  await requireSession();
  const e = env();
  if (!e.RUNNER_URL || !e.RUNNER_TOKEN) throw new RunnerUnavailableError("The code runner is not configured on this server.");
  let res: Response;
  try {
    res = await fetch(new URL("/run", e.RUNNER_URL), {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RUNNER_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ code, tests, language, sanitize }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new RunnerUnavailableError("The code runner did not respond. Try again shortly.");
  }
  if (!res.ok) throw new RunnerUnavailableError(`The code runner returned an error (${res.status}).`);
  const body = (await res.json()) as RunResult;
  return {
    status: body.status,
    passed: Number(body.passed) || 0,
    total: Number(body.total) || 0,
    output: String(body.output ?? "").slice(0, 20_000),
  };
}

export async function listExercises() {
  await requireSession();
  return db()
    .select({
      id: exercises.id,
      slug: exercises.slug,
      title: exercises.title,
      difficulty: exercises.difficulty,
      language: exercises.language,
      lessonSlug: lessons.slug,
      lessonTitle: lessons.title,
      trackTitle: tracks.title,
      solved: sql<boolean>`EXISTS (SELECT 1 FROM exercise_submission s WHERE s.exercise_id = ${exercises.id} AND s.status = 'passed')`,
      attempts: sql<number>`(SELECT count(*) FROM exercise_submission s WHERE s.exercise_id = ${exercises.id})`.mapWith(Number),
    })
    .from(exercises)
    .leftJoin(lessons, eq(exercises.lessonId, lessons.id))
    .leftJoin(modules, eq(lessons.moduleId, modules.id))
    .leftJoin(tracks, eq(modules.trackId, tracks.id))
    .orderBy(asc(tracks.position), asc(modules.position), asc(lessons.position), asc(exercises.position));
}

export async function exerciseSummary() {
  await requireSession();
  const rows = await listExercises();
  return { total: rows.length, solved: rows.filter((r) => r.solved).length };
}

export async function exercisesForLesson(lessonId: number) {
  await requireSession();
  return db()
    .select({ slug: exercises.slug, title: exercises.title, difficulty: exercises.difficulty })
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId))
    .orderBy(asc(exercises.position));
}

export async function getExercise(slug: string) {
  await requireSession();
  const [row] = await db()
    .select({ exercise: exercises, lessonSlug: lessons.slug, lessonTitle: lessons.title })
    .from(exercises)
    .leftJoin(lessons, eq(exercises.lessonId, lessons.id))
    .where(eq(exercises.slug, slug))
    .limit(1);
  if (!row) return null;
  const [draft] = await db().select().from(exerciseDrafts).where(eq(exerciseDrafts.exerciseId, row.exercise.id)).limit(1);
  const recent = await db()
    .select()
    .from(exerciseSubmissions)
    .where(eq(exerciseSubmissions.exerciseId, row.exercise.id))
    .orderBy(desc(exerciseSubmissions.createdAt), desc(exerciseSubmissions.id))
    .limit(5);
  return { ...row.exercise, lessonSlug: row.lessonSlug, lessonTitle: row.lessonTitle, draft: draft?.code ?? null, recent };
}

export async function saveDraft(exerciseId: number, code: string) {
  await requireSession();
  await db().insert(exerciseDrafts).values({ exerciseId, code }).onConflictDoUpdate({ target: exerciseDrafts.exerciseId, set: { code } });
}

/** Record a runner result. XP for the first pass only. */
export async function recordSubmission(exerciseId: number, code: string, r: RunResult, now = new Date()) {
  await requireSession();
  const [prior] = await db()
    .select({ id: exerciseSubmissions.id })
    .from(exerciseSubmissions)
    .where(and(eq(exerciseSubmissions.exerciseId, exerciseId), eq(exerciseSubmissions.status, "passed")))
    .limit(1);
  await db()
    .insert(exerciseSubmissions)
    .values({ exerciseId, code, status: r.status, passed: r.passed, total: r.total, output: r.output, createdAt: now });
  await saveDraft(exerciseId, code);
  const firstPass = r.status === "passed" && !prior;
  await recordActivity({ xp: firstPass ? XP.exerciseSolved : XP.exerciseAttempt }, now);
  return { firstPass };
}

/** Store an AI code review on a submission (PW-21). */
export async function saveCodeReview(submissionId: number, review: CodeReviewOutput) {
  await requireSession();
  await db().update(exerciseSubmissions).set({ aiReview: review }).where(eq(exerciseSubmissions.id, submissionId));
}

/** A stored review, or null when there is none or it no longer matches the schema. */
export function parseCodeReview(raw: unknown): CodeReviewOutput | null {
  if (raw == null) return null;
  const r = CodeReviewSchema.safeParse(raw);
  return r.success ? r.data : null;
}
