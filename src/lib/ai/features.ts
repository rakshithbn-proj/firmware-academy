import "server-only";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { generateStructured, streamText } from "./client";
import { mockFlashcards, mockLesson, mockQuiz, mockTutorReply } from "./mock";
import {
  FLASHCARDS_SYSTEM,
  flashcardsPrompt,
  LESSON_SYSTEM,
  lessonGenerationPrompt,
  type LessonContext,
  QUIZ_SYSTEM,
  quizPrompt,
  TUTOR_SYSTEM,
  tutorLessonContext,
} from "./prompts";
import { FlashcardsSchema, LessonSchema, QuizSchema, sanitizeFlashcards, sanitizeQuiz } from "./schemas";

export async function generateLesson(l: LessonContext) {
  const out = await generateStructured({
    feature: "lesson",
    system: [LESSON_SYSTEM],
    prompt: lessonGenerationPrompt(l),
    schema: LessonSchema,
    effort: "high",
    maxTokens: 32000,
    mock: () => mockLesson(l),
  });
  return out.markdown.trim();
}

export async function generateQuiz(l: LessonContext) {
  const out = await generateStructured({
    feature: "quiz",
    system: [QUIZ_SYSTEM],
    prompt: quizPrompt(l),
    schema: QuizSchema,
    effort: "medium",
    mock: () => mockQuiz(l),
  });
  return sanitizeQuiz(out).questions;
}

export async function generateFlashcards(l: LessonContext) {
  const out = await generateStructured({
    feature: "flashcards",
    system: [FLASHCARDS_SYSTEM],
    prompt: flashcardsPrompt(l),
    schema: FlashcardsSchema,
    effort: "medium",
    mock: () => mockFlashcards(l),
  });
  return sanitizeFlashcards(out).cards;
}

/** Keep the last N messages of history to bound cost on very long threads. */
export const MAX_HISTORY_MESSAGES = 40;

export async function tutorReply(opts: {
  history: { role: "user" | "assistant"; content: string }[];
  lesson?: LessonContext | null;
  onText: (delta: string) => void;
  signal?: AbortSignal;
}) {
  let history = opts.history.slice(-MAX_HISTORY_MESSAGES);
  // The API requires the conversation to start with a user turn.
  while (history.length && history[0].role !== "user") history = history.slice(1);
  const messages: BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  const lastQuestion = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  return streamText({
    feature: "tutor",
    system: opts.lesson ? [TUTOR_SYSTEM, tutorLessonContext(opts.lesson)] : [TUTOR_SYSTEM],
    messages,
    effort: "medium",
    onText: opts.onText,
    signal: opts.signal,
    mock: () => mockTutorReply(lastQuestion, opts.lesson?.title),
  });
}
