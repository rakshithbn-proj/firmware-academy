import "server-only";
import { requireSession } from "@/lib/auth/session";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { missedQuestionCards, scoreQuiz, type QuizResult } from "@/lib/learning/quiz";
import { XP } from "@/lib/learning/streak";
import { db, inTransaction } from "../client";
import { quizAttempts, quizzes, type QuizQuestion } from "../schema";
import { addCards, cardsForLesson } from "./flashcards";
import { markLessonCompleted, recordActivity } from "./progress";

export type Quiz = typeof quizzes.$inferSelect;
export type BestScore = { score: number; total: number; percent: number; attempts: number };

async function latestBySource(lessonId: number, source: "seed" | "ai") {
  const [row] = await db()
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.lessonId, lessonId), eq(quizzes.source, source)))
    .orderBy(desc(quizzes.id))
    .limit(1);
  return row ?? null;
}

/** The lesson's current hand-written check and its newest AI quiz, with best scores. */
export async function lessonQuizzes(lessonId: number) {
  await requireSession();
  const [check, ai] = await Promise.all([latestBySource(lessonId, "seed"), latestBySource(lessonId, "ai")]);
  const best = await bestScores([check?.id, ai?.id].filter((x): x is number => typeof x === "number"));
  return {
    check: check ? { ...check, best: best.get(check.id) ?? null } : null,
    ai: ai ? { ...ai, best: best.get(ai.id) ?? null } : null,
  };
}

/** A specific quiz of this lesson, or by default its lesson check, else its newest AI quiz. */
export async function quizForLesson(lessonId: number, quizId?: number) {
  await requireSession();
  if (quizId) {
    const [row] = await db()
      .select()
      .from(quizzes)
      .where(and(eq(quizzes.id, quizId), eq(quizzes.lessonId, lessonId)))
      .limit(1);
    return row ?? null;
  }
  return (await latestBySource(lessonId, "seed")) ?? (await latestBySource(lessonId, "ai"));
}

/** Kept for callers that only need "the newest quiz" (AI generation redirect). */
export async function latestQuiz(lessonId: number) {
  await requireSession();
  const [row] = await db().select().from(quizzes).where(eq(quizzes.lessonId, lessonId)).orderBy(desc(quizzes.id)).limit(1);
  return row ?? null;
}

export async function getQuiz(id: number) {
  await requireSession();
  const [row] = await db().select().from(quizzes).where(eq(quizzes.id, id)).limit(1);
  return row ?? null;
}

export async function createQuiz(lessonId: number, questions: QuizQuestion[]) {
  await requireSession();
  const [row] = await db().insert(quizzes).values({ lessonId, questions, source: "ai" }).returning();
  return row;
}

export type AttemptOutcome = QuizResult & { lessonCompleted: boolean; missedCount: number };

/**
 * Record an attempt, award XP, and complete the lesson when the attempt passes (XP for completion is
 * awarded once, by markLessonCompleted). All of it is saved, or none of it.
 */
export async function submitAttempt(quizId: number, answers: number[], now = new Date(), confidence?: number[]): Promise<AttemptOutcome | null> {
  await requireSession();
  const quiz = await getQuiz(quizId);
  if (!quiz) return null;
  const result = scoreQuiz(quiz.questions, answers);
  const conf = confidence ? quiz.questions.map((_, i) => (confidence[i] === 0 || confidence[i] === 1 || confidence[i] === 2 ? confidence[i] : -1)) : null;
  const perfect = result.total > 0 && result.score === result.total;
  const lessonCompleted = await inTransaction(async () => {
    await db().insert(quizAttempts).values({ quizId, answers, confidence: conf, score: result.score, total: result.total, createdAt: now });
    await recordActivity({ xp: XP.quizTaken + (perfect ? XP.quizPerfectBonus : 0), quizzesTaken: 1 }, now);
    return result.passed ? markLessonCompleted(quiz.lessonId, now) : false;
  });
  return { ...result, lessonCompleted, missedCount: result.total - result.score };
}

/** Add the questions missed in an attempt to the review deck, skipping cards the lesson already has. */
export async function addMissedToDeck(quizId: number, answers: number[], now = new Date()) {
  await requireSession();
  const quiz = await getQuiz(quizId);
  if (!quiz) return null;
  const existing = new Set((await cardsForLesson(quiz.lessonId)).map((c) => c.front.trim().toLowerCase()));
  const cards = missedQuestionCards(quiz.questions, answers).filter((c) => !existing.has(c.front.toLowerCase()));
  await addCards(
    cards.map((c) => ({ ...c, lessonId: quiz.lessonId })),
    now,
  );
  return { added: cards.length };
}

async function bestScores(quizIds: number[]) {
  const map = new Map<number, BestScore>();
  if (!quizIds.length) return map;
  const rows = await db()
    .select({
      quizId: quizAttempts.quizId,
      score: quizAttempts.score,
      total: quizAttempts.total,
      attempts: sql<number>`count(*) over (partition by ${quizAttempts.quizId})`.mapWith(Number),
    })
    .from(quizAttempts)
    .where(inArray(quizAttempts.quizId, quizIds));
  for (const r of rows) {
    const percent = r.total ? Math.round((r.score / r.total) * 100) : 0;
    const prev = map.get(r.quizId);
    if (!prev || percent > prev.percent) map.set(r.quizId, { score: r.score, total: r.total, percent, attempts: r.attempts });
  }
  return map;
}

export async function bestAttempt(quizId: number) {
  await requireSession();
  return (await bestScores([quizId])).get(quizId) ?? null;
}

/** Best quiz percentage per lesson (any quiz of the lesson), for curriculum lists. */
export async function bestPercentByLesson() {
  await requireSession();
  const rows = await db()
    .select({
      lessonId: quizzes.lessonId,
      best: sql<number>`max(round(100.0 * ${quizAttempts.score} / nullif(${quizAttempts.total}, 0)))`.mapWith(Number),
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .groupBy(quizzes.lessonId);
  return new Map(rows.map((r) => [r.lessonId, r.best]));
}

/** Lessons that have a quiz available (hand-written or generated). */
export async function lessonIdsWithQuiz() {
  await requireSession();
  const rows = await db().selectDistinct({ lessonId: quizzes.lessonId }).from(quizzes);
  return new Set(rows.map((r) => r.lessonId));
}
