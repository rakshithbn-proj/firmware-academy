import { describe, expect, it } from "vitest";
import { missedQuestionCards, PASS_PERCENT, quizProblems, scoreQuiz, shuffleChoices } from "@/lib/learning/quiz";

const Q = (answerIndex: number) => ({ question: "q", choices: ["a", "b", "c", "d"], answerIndex, explanation: "e" });

describe("scoreQuiz", () => {
  it("scores correct answers", () => {
    const r = scoreQuiz([Q(0), Q(1), Q(2)], [0, 1, 3]);
    expect(r.score).toBe(2);
    expect(r.total).toBe(3);
    expect(r.percent).toBe(67);
    expect(r.perQuestion.map((p) => p.correct)).toEqual([true, true, false]);
  });
  it("treats missing answers as wrong", () => {
    expect(scoreQuiz([Q(0), Q(1)], [0]).score).toBe(1);
  });
  it("handles an empty quiz", () => {
    expect(scoreQuiz([], []).percent).toBe(0);
  });
});

describe("passing", () => {
  it(`passes at ${PASS_PERCENT}% and above`, () => {
    expect(scoreQuiz([Q(0), Q(0), Q(0), Q(0), Q(0)], [0, 0, 0, 0, 1]).passed).toBe(true); // 80%
    expect(scoreQuiz([Q(0), Q(0), Q(0), Q(0), Q(0)], [0, 0, 0, 1, 1]).passed).toBe(false); // 60%
    expect(scoreQuiz([], []).passed).toBe(false);
  });
});

describe("missedQuestionCards", () => {
  it("makes a card per wrong or skipped question with the right answer and explanation", () => {
    const qs = [
      { question: " Which? ", choices: ["a", "b"], answerIndex: 1, explanation: "because b" },
      { question: "Right one", choices: ["a", "b"], answerIndex: 0, explanation: "x" },
      { question: "Skipped", choices: ["a", "b"], answerIndex: 0, explanation: "y" },
    ];
    expect(missedQuestionCards(qs, [0, 0])).toEqual([
      { front: "Which?", back: "**b**\n\nbecause b" },
      { front: "Skipped", back: "**a**\n\ny" },
    ]);
  });
});

describe("quizProblems", () => {
  it("accepts a well-formed quiz and flags broken ones", () => {
    expect(quizProblems([Q(1)])).toEqual([]);
    expect(quizProblems([])).toContain("quiz has no questions");
    expect(quizProblems([{ ...Q(4) }])).toContain("question 1: answerIndex out of range");
    expect(quizProblems([{ ...Q(0), choices: ["a", "a"] }])).toContain("question 1: duplicate choices");
    expect(quizProblems([{ ...Q(0), explanation: " " }])).toContain("question 1: missing explanation");
  });
});

describe("shuffleChoices", () => {
  const q = { question: "Which register?", choices: ["right", "w1", "w2", "w3"], answerIndex: 0, explanation: "e" };
  it("is a deterministic permutation that keeps the correct answer", () => {
    const a = shuffleChoices(q);
    expect(a).toEqual(shuffleChoices(q));
    expect([...a.choices].sort()).toEqual([...q.choices].sort());
    expect(a.choices[a.answerIndex]).toBe("right");
  });
  it("does not leave every answer in the same position", () => {
    const positions = new Set(
      Array.from({ length: 20 }, (_, i) => shuffleChoices({ ...q, question: `question ${i}` }).answerIndex),
    );
    expect(positions.size).toBeGreaterThan(1);
  });
});
