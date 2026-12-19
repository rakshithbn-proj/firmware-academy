import type { QuizQuestion } from "@/lib/db/schema";

/** Score (percent) at or above which a quiz counts as passed and completes its lesson. */
export const PASS_PERCENT = 80;

export type QuizResult = {
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  perQuestion: { correct: boolean; chosen: number; answerIndex: number }[];
};

export function scoreQuiz(questions: QuizQuestion[], answers: number[]): QuizResult {
  const perQuestion = questions.map((q, i) => {
    const chosen = Number.isInteger(answers[i]) ? answers[i] : -1;
    return { correct: chosen === q.answerIndex, chosen, answerIndex: q.answerIndex };
  });
  const score = perQuestion.filter((p) => p.correct).length;
  const total = questions.length;
  const percent = total ? Math.round((score / total) * 100) : 0;
  return { score, total, percent, passed: total > 0 && percent >= PASS_PERCENT, perQuestion };
}

/**
 * Turn the questions answered wrongly (or skipped) into flashcards: the question on the front, the
 * correct answer and its explanation on the back. Order follows the quiz.
 */
export function missedQuestionCards(questions: QuizQuestion[], answers: number[]): { front: string; back: string }[] {
  return scoreQuiz(questions, answers)
    .perQuestion.map((p, i) => ({ p, q: questions[i] }))
    .filter(({ p }) => !p.correct)
    .map(({ q }) => ({
      front: q.question.trim(),
      back: `**${q.choices[q.answerIndex].trim()}**\n\n${q.explanation.trim()}`,
    }));
}

/** Structural problems with a question set (used for hand-written seed quizzes and in tests). */
export function quizProblems(questions: QuizQuestion[]): string[] {
  const problems: string[] = [];
  if (questions.length === 0) problems.push("quiz has no questions");
  questions.forEach((q, i) => {
    const at = `question ${i + 1}`;
    if (!q.question.trim()) problems.push(`${at}: empty question`);
    if (q.choices.length < 2 || q.choices.length > 6) problems.push(`${at}: needs 2-6 choices`);
    if (q.choices.some((c) => !c.trim())) problems.push(`${at}: empty choice`);
    if (new Set(q.choices.map((c) => c.trim())).size !== q.choices.length) problems.push(`${at}: duplicate choices`);
    if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= q.choices.length)
      problems.push(`${at}: answerIndex out of range`);
    if (!q.explanation.trim()) problems.push(`${at}: missing explanation`);
  });
  return problems;
}

/** FNV-1a 32-bit: a tiny stable string hash for deterministic shuffles. */
function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Deterministically shuffle a question's choices (seeded by the question text) and remap answerIndex.
 * Lets hand-written quizzes list the correct answer anywhere without it always landing on the same
 * letter, while staying stable across seeds so stored attempts remain meaningful.
 */
export function shuffleChoices(q: QuizQuestion): QuizQuestion {
  let state = hash32(q.question) || 1;
  const rand = () => {
    // xorshift32
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
  const order = q.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...q, choices: order.map((i) => q.choices[i]), answerIndex: order.indexOf(q.answerIndex) };
}
