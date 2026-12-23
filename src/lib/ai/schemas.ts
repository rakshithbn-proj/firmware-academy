import { z } from "zod";

export const LessonSchema = z.object({
  markdown: z.string().describe("The full lesson body in GitHub-flavoured markdown, starting with a level-2 heading. No level-1 heading."),
});

export const QuizSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string(),
        choices: z.array(z.string()).describe("Exactly 4 answer options"),
        answerIndex: z.number().int().describe("0-based index of the correct choice"),
        explanation: z.string().describe("1-3 sentences explaining why the answer is correct"),
      }),
    )
    .describe("Exactly 5 questions"),
});

export const FlashcardsSchema = z.object({
  cards: z
    .array(z.object({ front: z.string().describe("A question or prompt"), back: z.string().describe("A concise answer") }))
    .describe("Between 5 and 10 cards"),
});

export const DesignReviewSchema = z.object({
  summary: z.string().describe("2-4 sentence overall assessment"),
  items: z
    .array(
      z.object({
        id: z.string().describe("The rubric item id, copied exactly"),
        score: z.number().int().describe("0 = missed, 1 = partly covered, 2 = fully covered"),
        comment: z.string().describe("One sentence of evidence from the answer"),
      }),
    )
    .describe("One entry per rubric item"),
  improvements: z.array(z.string()).describe("3-5 concrete things to add or change, most important first"),
});

export const SourceLessonSchema = z.object({
  title: z.string().describe("Short lesson title naming what the code does"),
  markdown: z.string().describe("The explanation in GitHub-flavoured markdown, starting with a level-2 heading. No level-1 heading."),
  citations: z
    .array(
      z.object({
        path: z.string().describe("The file's path, exactly as given"),
        startLine: z.number().int().describe("First line, as numbered in the excerpt"),
        endLine: z.number().int().describe("Last line, inclusive"),
        note: z.string().describe("What these lines do, one sentence"),
      }),
    )
    .describe("3-8 line ranges inside the excerpts that the explanation relies on"),
});

export const DebugAnalysisSchema = z.object({
  summary: z.string().describe("2-3 sentences: what most likely happened"),
  causes: z
    .array(
      z.object({
        cause: z.string().describe("A specific candidate root cause"),
        evidence: z.string().describe("The exact text or decoded fact from the dump that supports it"),
        likelihood: z.enum(["high", "medium", "low"]),
      }),
    )
    .describe("2-4 candidate causes, most likely first"),
  steps: z.array(z.string()).describe("3-6 concrete next debugging steps, in order"),
  lessons: z.array(z.string()).describe("Up to 3 lesson slugs from the allowed list, most relevant first"),
});
export type DebugAnalysisOutput = z.infer<typeof DebugAnalysisSchema>;

const ScoredItem = z.object({
  id: z.string().describe("The item id, copied exactly"),
  score: z.number().int().describe("0 = missed, 1 = partly covered, 2 = fully covered"),
  comment: z.string().describe("One sentence of evidence from the learner's answer"),
});

export const DrillFeedbackSchema = z.object({
  summary: z.string().describe("2-3 sentences: how an interviewer would read this answer"),
  rubric: z.array(ScoredItem).describe("One entry per rubric item"),
  followUps: z.array(ScoredItem).describe("One entry per follow-up question"),
  improvements: z.array(z.string()).describe("2-4 concrete things to say differently next time, most important first"),
});
export type DrillFeedbackOutput = z.infer<typeof DrillFeedbackSchema>;

export const CodeReviewSchema = z.object({
  summary: z.string().describe("2-3 sentences on the code and the test result"),
  issues: z
    .array(
      z.object({
        line: z.number().int().nullable().describe("Line number in the submitted code, or null if not tied to one line"),
        severity: z.enum(["bug", "risk", "style"]),
        comment: z.string().describe("What is wrong and why, without writing the fix in full"),
      }),
    )
    .describe("0-6 issues, most serious first"),
  nextStep: z.string().describe("The single most useful thing to try next"),
});
export type CodeReviewOutput = z.infer<typeof CodeReviewSchema>;

export type SourceLessonOutput = z.infer<typeof SourceLessonSchema>;

export type DesignReviewOutput = z.infer<typeof DesignReviewSchema>;

export type LessonOutput = z.infer<typeof LessonSchema>;
export type QuizOutput = z.infer<typeof QuizSchema>;
export type FlashcardsOutput = z.infer<typeof FlashcardsSchema>;

/** Post-validation beyond what JSON schema enforces (counts, index ranges). */
export function sanitizeQuiz(q: QuizOutput): QuizOutput {
  const questions = q.questions.filter((x) => x.choices.length >= 2 && x.answerIndex >= 0 && x.answerIndex < x.choices.length).slice(0, 10);
  if (questions.length === 0) throw new Error("Quiz generation returned no valid questions");
  return { questions };
}

export function sanitizeFlashcards(c: FlashcardsOutput): FlashcardsOutput {
  const cards = c.cards
    .map((x) => ({ front: x.front.trim(), back: x.back.trim() }))
    .filter((x) => x.front && x.back)
    .slice(0, 15);
  if (cards.length === 0) throw new Error("Flashcard generation returned no cards");
  return { cards };
}
