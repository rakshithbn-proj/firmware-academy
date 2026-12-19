import { describe, expect, it } from "vitest";
import { mockFlashcards, mockLesson, mockQuiz } from "@/lib/ai/mock";
import {
  flashcardsPrompt,
  lessonGenerationPrompt,
  LESSON_SYSTEM,
  MAX_CONTEXT_CHARS,
  quizPrompt,
  threadTitleFrom,
  TUTOR_SYSTEM,
  tutorLessonContext,
  type LessonContext,
} from "@/lib/ai/prompts";
import { FlashcardsSchema, LessonSchema, QuizSchema, sanitizeFlashcards, sanitizeQuiz } from "@/lib/ai/schemas";

const L: LessonContext = {
  trackTitle: "Embedded C",
  moduleTitle: "C for the Metal",
  title: "volatile",
  summary: "Why volatile matters",
  objectives: ["Explain volatile", "Use volatile structs"],
  contentMd: "## Body\nSome text",
};

describe("prompts", () => {
  it("system prompts are stable (cacheable) — no dates or random ids", () => {
    for (const s of [TUTOR_SYSTEM, LESSON_SYSTEM]) {
      expect(s).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    }
  });
  it("include lesson spec and objectives", () => {
    const p = lessonGenerationPrompt(L);
    expect(p).toContain("Lesson: volatile");
    expect(p).toContain("- Explain volatile");
    expect(p).not.toContain("<lesson_content>");
  });
  it("include lesson content for quiz/cards/tutor, truncated to the limit", () => {
    expect(quizPrompt(L)).toContain("<lesson_content>");
    expect(flashcardsPrompt(L)).toContain("Some text");
    const long = tutorLessonContext({ ...L, contentMd: "x".repeat(MAX_CONTEXT_CHARS + 500) });
    expect(long.length).toBeLessThan(MAX_CONTEXT_CHARS + 1000);
  });
  it("derives short thread titles", () => {
    expect(threadTitleFrom("  How   does\nDMA work? ")).toBe("How does DMA work?");
    expect(threadTitleFrom("a".repeat(100))).toHaveLength(58);
    expect(threadTitleFrom("   ")).toBe("New chat");
  });
});

describe("schemas and mocks", () => {
  it("mocks satisfy the output schemas", () => {
    expect(LessonSchema.parse(mockLesson(L)).markdown).toContain("## volatile");
    expect(QuizSchema.parse(mockQuiz(L)).questions).toHaveLength(5);
    expect(FlashcardsSchema.parse(mockFlashcards(L)).cards.length).toBeGreaterThanOrEqual(5);
  });
  it("sanitizeQuiz drops questions with out-of-range answers", () => {
    const q = mockQuiz(L);
    q.questions[0].answerIndex = 9;
    expect(sanitizeQuiz(q).questions).toHaveLength(4);
    expect(() => sanitizeQuiz({ questions: [] })).toThrow();
  });
  it("sanitizeFlashcards trims and drops empty cards", () => {
    expect(sanitizeFlashcards({ cards: [{ front: " a ", back: " b " }, { front: "", back: "x" }] }).cards).toEqual([{ front: "a", back: "b" }]);
  });
});
