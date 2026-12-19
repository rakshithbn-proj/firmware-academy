import "server-only";
import { desc, eq } from "drizzle-orm";
import { scoreQuiz } from "@/lib/learning/quiz";
import { XP } from "@/lib/learning/streak";
import { db } from "../client";
import { quizAttempts, quizzes, type QuizQuestion } from "../schema";
import { recordActivity } from "./progress";

export async function latestQuiz(lessonId: number) {
  const [row] = await db().select().from(quizzes).where(eq(quizzes.lessonId, lessonId)).orderBy(desc(quizzes.id)).limit(1);
  return row ?? null;
}

export async function getQuiz(id: number) {
  const [row] = await db().select().from(quizzes).where(eq(quizzes.id, id)).limit(1);
  return row ?? null;
}

export async function createQuiz(lessonId: number, questions: QuizQuestion[]) {
  const [row] = await db().insert(quizzes).values({ lessonId, questions }).returning();
  return row;
}

export async function submitAttempt(quizId: number, answers: number[], now = new Date()) {
  const quiz = await getQuiz(quizId);
  if (!quiz) return null;
  const result = scoreQuiz(quiz.questions, answers);
  await db().insert(quizAttempts).values({ quizId, answers, score: result.score, total: result.total, createdAt: now });
  const perfect = result.total > 0 && result.score === result.total;
  await recordActivity({ xp: XP.quizTaken + (perfect ? XP.quizPerfectBonus : 0), quizzesTaken: 1 }, now);
  return result;
}

export async function bestAttempt(quizId: number) {
  const rows = await db().select().from(quizAttempts).where(eq(quizAttempts.quizId, quizId));
  if (!rows.length) return null;
  return rows.reduce((best, r) => (r.score / r.total > best.score / best.total ? r : best));
}
