// Deterministic stand-ins for Claude, used when AI_MOCK=1 or no API key is configured.
// They let tests, CI and keyless dev sessions exercise every AI flow with zero cost.
import type {
  CodeReviewOutput,
  DebugAnalysisOutput,
  DesignReviewOutput,
  DrillFeedbackOutput,
  SourceLessonOutput,
  FlashcardsOutput,
  LessonOutput,
  QuizOutput,
} from "./schemas";
import type { LessonContext } from "./prompts";

export function mockLesson(l: LessonContext): LessonOutput {
  const objectives = l.objectives.map((o) => `- ${o}`).join("\n");
  return {
    markdown: `## ${l.title}

> _Mock lesson generated without calling the AI (AI mock mode)._

${l.summary}

### What you will learn

${objectives || "- The core ideas of this topic"}

### Example

\`\`\`c
#include <stdint.h>

volatile uint32_t *const reg = (uint32_t *)0x40000000u;

void example(void) {
    *reg |= (1u << 3);   /* set bit 3 */
}
\`\`\`

## Key takeaways

- This is placeholder content for **${l.title}**.
- Configure \`ANTHROPIC_API_KEY\` and set \`AI_MOCK=0\` to generate the real lesson.
- Regenerate the lesson once the API is enabled.
`,
  };
}

export function mockQuiz(l: LessonContext): QuizOutput {
  return {
    questions: [
      {
        question: `Mock question 1 about ${l.title}: which keyword prevents the compiler from caching a hardware register read?`,
        choices: ["`static`", "`volatile`", "`const`", "`register`"],
        answerIndex: 1,
        explanation: "`volatile` makes every access observable, so the compiler must re-read the register.",
      },
      {
        question: "Which expression sets bit 5 of `reg` without changing other bits?",
        choices: ["`reg = 1u << 5;`", "`reg &= (1u << 5);`", "`reg |= (1u << 5);`", "`reg ^= 5;`"],
        answerIndex: 2,
        explanation: "OR-ing with a single-bit mask sets that bit and leaves the rest untouched.",
      },
      {
        question: "Lower numeric NVIC priority values on Cortex-M mean…",
        choices: ["Lower urgency", "Higher urgency", "The interrupt is disabled", "Nothing; priorities are ignored"],
        answerIndex: 1,
        explanation: "On Cortex-M a lower priority number is more urgent and can preempt higher numbers.",
      },
      {
        question: "What does the 'N' in UART '8N1' stand for?",
        choices: ["No parity", "Nine data bits", "Negative logic", "No stop bit"],
        answerIndex: 0,
        explanation: "8N1 = 8 data bits, no parity, 1 stop bit.",
      },
      {
        question: "Why keep ISRs short?",
        choices: [
          "The compiler limits ISR size",
          "Long ISRs increase latency for other interrupts and tasks",
          "ISRs cannot call functions",
          "Flash memory is slower in handler mode",
        ],
        answerIndex: 1,
        explanation: "While an ISR runs, equal/lower priority work waits, increasing latency and jitter.",
      },
    ],
  };
}

export function mockFlashcards(l: LessonContext): FlashcardsOutput {
  return {
    cards: [
      { front: `What is the main idea of "${l.title}"?`, back: l.summary },
      {
        front: "What does `volatile` guarantee?",
        back: "Every read/write is performed as written — no caching or elision by the compiler.",
      },
      { front: "Does `volatile` make `x++` atomic?", back: "No. It is still a read-modify-write that an interrupt can tear." },
      { front: "Idiom to clear bit n of `reg`?", back: "`reg &= ~(1u << n);`" },
      { front: "UART idle line level?", back: "High (logic 1); the start bit pulls it low." },
    ],
  };
}

export function mockTutorReply(question: string, lessonTitle?: string, source?: { startLine: number; endLine: number }): string {
  const topic = lessonTitle ? ` about **${lessonTitle}**` : "";
  const cite = source
    ? `\n\nIn the attached excerpt, the key lines are [L${source.startLine}-L${source.endLine}]; line [L${source.endLine + 1000}] is outside it.`
    : "";
  return `_(AI mock mode — no API call was made.)_

You asked${topic}:

> ${question.replace(/\n+/g, " ").slice(0, 200)}

${cite}

Here's how I'd approach it:

1. Identify the hardware resource involved (register, peripheral, interrupt).
2. Check what the datasheet/reference manual says about access rules.
3. Write the smallest C snippet that demonstrates the behaviour:

\`\`\`c
volatile uint32_t flag;
void ISR(void) { flag = 1; }
\`\`\`

Enable the real tutor by setting \`ANTHROPIC_API_KEY\` and \`AI_MOCK=0\`.`;
}

/** Split text into small chunks to simulate streaming. */
export function chunk(text: string, size = 24): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

/** Mock design review: scores by whether the relevant section has any substantive text. */
export function mockDesignReview(rubric: { id: string; section: string }[], answers: Record<string, string>): DesignReviewOutput {
  const words = (id: string) => (answers[id] ?? "").trim().split(/\s+/).filter(Boolean).length;
  return {
    summary: "Mock review generated without calling the AI (AI mock mode). Scores reflect only how much you wrote per section.",
    items: rubric.map((r) => {
      const w = r.section === "general" ? Object.keys(answers).reduce((n, k) => n + words(k), 0) / 4 : words(r.section);
      const score = w >= 40 ? 2 : w >= 10 ? 1 : 0;
      return { id: r.id, score, comment: `${Math.round(w)} words in this part.` };
    }),
    improvements: [
      "Quantify the main budgets.",
      "Name one alternative and why you rejected it.",
      "Describe the safe state for each fault.",
    ],
  };
}

/** Mock source walkthrough: cites only real lines of the excerpt, and says it is a mock. */
export function mockSourceLesson(d: { excerpts: { path: string; startLine: number; endLine: number }[] }): SourceLessonOutput {
  const names = d.excerpts.map((e) => `${e.path.split("/").pop()} lines ${e.startLine}–${e.endLine}`);
  const last = d.excerpts[d.excerpts.length - 1];
  return {
    title: `Walkthrough: ${names.join(", ")}`,
    markdown: `## What this code does\n\n> _Mock explanation generated without calling the AI (AI mock mode)._\n\nRead the cited lines below alongside the full file on GitHub.`,
    citations: [
      ...d.excerpts.map((e) => ({
        path: e.path,
        startLine: e.startLine,
        endLine: Math.min(e.endLine, e.startLine + 4),
        note: "Start of the excerpt.",
      })),
      { path: last.path, startLine: last.endLine + 50, endLine: last.endLine + 60, note: "Out of range: must be dropped by validation." },
    ],
  };
}

export function mockDebugAnalysis(d: { kind: string; findings: string[]; lessonSlugs: string[] }): DebugAnalysisOutput {
  return {
    summary: `_(AI mock mode — no API call was made.)_ A ${d.kind} with ${d.findings.length} decoded finding(s).`,
    causes: [
      { cause: d.findings[0] ?? "Not enough information", evidence: "Decoded by the app before the AI was asked.", likelihood: "high" },
      { cause: "Memory corruption earlier in the run", evidence: "Mock evidence.", likelihood: "low" },
    ],
    steps: [
      "Reproduce with the debugger attached.",
      "Map the faulting address to a source line.",
      "Add a watchpoint on the corrupted variable.",
    ],
    // The second slug is not allowed: the caller must drop it.
    lessons: [...d.lessonSlugs.slice(0, 1), "not-a-real-lesson"],
  };
}

export function mockDrillFeedback(d: { rubricIds: string[]; followUpIds: string[]; answer: string }): DrillFeedbackOutput {
  const blank = !d.answer.trim();
  return {
    summary: `_(AI mock mode — no API call was made.)_ ${blank ? "The answer was blank." : "A first pass over the rubric."}`,
    rubric: [
      ...d.rubricIds.map((id, i) => ({ id, score: blank ? 0 : i === 0 ? 2 : 1, comment: "Mock evidence." })),
      { id: "not-a-rubric-item", score: 2, comment: "Unknown id: must be dropped." },
    ],
    followUps: d.followUpIds.map((id) => ({ id, score: blank ? 0 : 7, comment: "Out-of-range score: must be clamped." })),
    improvements: ["Lead with the root cause before the details.", "Name the concrete register or API you would use."],
  };
}

export function mockCodeReview(d: { lines: number; status: string }): CodeReviewOutput {
  return {
    summary: `_(AI mock mode — no API call was made.)_ The tests ${d.status === "passed" ? "pass" : "do not all pass"}.`,
    issues: [
      { line: 1, severity: "risk", comment: "Mock issue on the first line." },
      { line: d.lines + 100, severity: "bug", comment: "Out-of-range line: must be dropped." },
      { line: null, severity: "style", comment: "Mock general comment." },
    ],
    nextStep: "Add a test for the boundary case.",
  };
}
