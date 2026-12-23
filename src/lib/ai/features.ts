import "server-only";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { generateStructured, streamText } from "./client";
import {
  mockCodeReview,
  mockDrillFeedback,
  mockDebugAnalysis,
  mockDesignReview,
  mockSourceLesson,
  mockFlashcards,
  mockLesson,
  mockQuiz,
  mockTutorReply,
} from "./mock";
import {
  CODE_REVIEW_SYSTEM,
  codeReviewPrompt,
  DRILL_FEEDBACK_SYSTEM,
  drillFeedbackPrompt,
  DEBUG_SYSTEM,
  debugPrompt,
  DESIGN_REVIEW_SYSTEM,
  SOURCE_LESSON_SYSTEM,
  sourceLessonPrompt,
  designReviewPrompt,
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
import {
  CodeReviewSchema,
  DrillFeedbackSchema,
  DebugAnalysisSchema,
  DesignReviewSchema,
  SourceLessonSchema,
  FlashcardsSchema,
  LessonSchema,
  QuizSchema,
  sanitizeFlashcards,
  sanitizeQuiz,
} from "./schemas";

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
  /** Pinned excerpt context from tutorSourceContext (PW-18), and its line range for the mock. */
  source?: { context: string; startLine: number; endLine: number } | null;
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
    system: [TUTOR_SYSTEM, ...(opts.lesson ? [tutorLessonContext(opts.lesson)] : []), ...(opts.source ? [opts.source.context] : [])],
    messages,
    effort: "medium",
    onText: opts.onText,
    signal: opts.signal,
    mock: () => mockTutorReply(lastQuestion, opts.lesson?.title, opts.source ?? undefined),
  });
}

export async function reviewDesign(d: {
  title: string;
  brief: string;
  givens: string[];
  durationMin: number;
  sections: { id: string; title: string; answer: string }[];
  diagram: string;
  rubric: { id: string; section: string; label: string }[];
}) {
  const answers = Object.fromEntries(d.sections.map((s) => [s.id, s.answer]));
  const out = await generateStructured({
    feature: "design_review",
    system: [DESIGN_REVIEW_SYSTEM],
    prompt: designReviewPrompt(d),
    schema: DesignReviewSchema,
    effort: "high",
    maxTokens: 16000,
    mock: () => mockDesignReview(d.rubric, answers),
  });
  const ids = new Set(d.rubric.map((r) => r.id));
  return {
    ...out,
    items: out.items.filter((i) => ids.has(i.id)).map((i) => ({ ...i, score: Math.min(2, Math.max(0, Math.round(i.score))) })),
  };
}

/** Explain one or more excerpts pinned to a commit. Citations are returned raw; callers must validate them. */
export async function explainSource(d: {
  owner: string;
  repo: string;
  sha: string;
  excerpts: { path: string; language: string; startLine: number; endLine: number; numbered: string }[];
}) {
  return generateStructured({
    feature: "source_lesson",
    system: [SOURCE_LESSON_SYSTEM],
    prompt: sourceLessonPrompt(d),
    schema: SourceLessonSchema,
    effort: "high",
    maxTokens: 16000,
    mock: () => mockSourceLesson(d),
  });
}

/**
 * Analyse a crash dump or log (PW-20), building on the deterministic decode. Lesson slugs are
 * filtered to the allowed list, so the model can only point at lessons that exist.
 */
export async function analyzeDump(d: {
  kind: string;
  facts: { label: string; value: string }[];
  findings: string[];
  trace: string[];
  dump: string;
  lessons: { slug: string; title: string }[];
}) {
  const allowed = new Set(d.lessons.map((l) => l.slug));
  const out = await generateStructured({
    feature: "debug_analysis",
    system: [DEBUG_SYSTEM],
    prompt: debugPrompt(d),
    schema: DebugAnalysisSchema,
    effort: "high",
    maxTokens: 8000,
    mock: () => mockDebugAnalysis({ kind: d.kind, findings: d.findings, lessonSlugs: d.lessons.map((l) => l.slug) }),
  });
  return { ...out, lessons: [...new Set(out.lessons.filter((s) => allowed.has(s)))].slice(0, 3) };
}

const clampScore = (n: number) => Math.min(2, Math.max(0, Math.round(n)));

/** Keep one entry per known id (first wins), with scores clamped to 0–2. */
function keepKnown<T extends { id: string; score: number }>(items: T[], ids: string[]): T[] {
  const known = new Set(ids);
  const seen = new Set<string>();
  return items.flatMap((i) => (known.has(i.id) && !seen.has(i.id) && seen.add(i.id) ? [{ ...i, score: clampScore(i.score) }] : []));
}

/** Rubric feedback on a drill attempt (PW-21). Suggestions only: the learner's own scores stay authoritative. */
export async function drillFeedback(d: {
  title: string;
  prompt: string;
  answer: string;
  rubric: { id: string; label: string; critical?: boolean }[];
  followUps: { id: string; question: string; keyPoints: string[]; answer: string }[];
}) {
  const rubricIds = d.rubric.map((r) => r.id);
  const followUpIds = d.followUps.map((f) => f.id);
  const out = await generateStructured({
    feature: "drill_feedback",
    system: [DRILL_FEEDBACK_SYSTEM],
    prompt: drillFeedbackPrompt(d),
    schema: DrillFeedbackSchema,
    effort: "high",
    maxTokens: 8000,
    mock: () => mockDrillFeedback({ rubricIds, followUpIds, answer: d.answer }),
  });
  return { ...out, rubric: keepKnown(out.rubric, rubricIds), followUps: keepKnown(out.followUps, followUpIds) };
}

/** Review of a submitted exercise solution (PW-21). Line numbers outside the code are dropped. */
export async function reviewCode(d: {
  title: string;
  language: "c" | "cpp";
  prompt: string;
  code: string;
  status: string;
  passed: number;
  total: number;
  output: string;
}) {
  const lines = d.code.split("\n");
  const numbered = lines.map((l, i) => `${String(i + 1).padStart(4)}  ${l}`).join("\n");
  const out = await generateStructured({
    feature: "code_review",
    system: [CODE_REVIEW_SYSTEM],
    prompt: codeReviewPrompt({ ...d, numbered }),
    schema: CodeReviewSchema,
    effort: "high",
    maxTokens: 8000,
    mock: () => mockCodeReview({ lines: lines.length, status: d.status }),
  });
  return { ...out, issues: out.issues.filter((i) => i.line === null || (i.line >= 1 && i.line <= lines.length)).slice(0, 6) };
}
