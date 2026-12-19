import { describe, expect, it } from "vitest";
import { scoreQuiz } from "@/lib/learning/quiz";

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
