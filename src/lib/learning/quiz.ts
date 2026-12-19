import type { QuizQuestion } from "@/lib/db/schema";

export type QuizResult = {
  score: number;
  total: number;
  percent: number;
  perQuestion: { correct: boolean; chosen: number; answerIndex: number }[];
};

export function scoreQuiz(questions: QuizQuestion[], answers: number[]): QuizResult {
  const perQuestion = questions.map((q, i) => {
    const chosen = Number.isInteger(answers[i]) ? answers[i] : -1;
    return { correct: chosen === q.answerIndex, chosen, answerIndex: q.answerIndex };
  });
  const score = perQuestion.filter((p) => p.correct).length;
  const total = questions.length;
  return { score, total, percent: total ? Math.round((score / total) * 100) : 0, perQuestion };
}
