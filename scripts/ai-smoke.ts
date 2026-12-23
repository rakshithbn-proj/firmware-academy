// Live AI smoke test (PW-07): calls each of the six AI features ONCE against the real Anthropic API,
// through src/lib/ai/client.ts (budget check + usage recording), and prints the result and cost.
// It spends real money (well under $2 at current prices) and is never run by CI or tests.
//
//   ANTHROPIC_API_KEY=... AI_MOCK=0 npm run ai:smoke -- --yes-spend-money
//
// Needs DATABASE_URL (usage is recorded in ai_usage; `bash scripts/dev-setup.sh` provides one).
import "./load-env";
import { gt } from "drizzle-orm";
import { explainSource, generateFlashcards, generateLesson, generateQuiz, reviewDesign, tutorReply } from "../src/lib/ai/features";
import { closeDb, db } from "../src/lib/db/client";
import { aiUsage } from "../src/lib/db/schema";
import { aiMode, env } from "../src/lib/env";

const LESSON = {
  trackTitle: "Advanced Embedded C/C++",
  moduleTitle: "Memory and hardware access",
  title: "volatile and memory-mapped registers",
  summary: "When volatile is required, what it does not guarantee, and how to access device registers safely.",
  objectives: ["Explain what volatile guarantees", "Show why volatile is not a synchronisation primitive"],
  contentMd: "## Why volatile exists\n\nThe compiler may cache a register read in a CPU register unless the object is volatile.",
};

const SOURCE = [
  "1  static inline uint32_t reg_read(volatile uint32_t *r) { return *r; }",
  "2  void uart_putc(volatile uint32_t *base, char c) {",
  "3    while ((reg_read(base + 1) & (1u << 5)) == 0) { }",
  "4    base[0] = (uint32_t)c;",
  "5  }",
].join("\n");

type Check = { name: string; run: () => Promise<string> };

const checks: Check[] = [
  { name: "lesson", run: async () => `${(await generateLesson(LESSON)).length} chars of markdown` },
  { name: "quiz", run: async () => `${(await generateQuiz(LESSON)).length} questions` },
  { name: "flashcards", run: async () => `${(await generateFlashcards(LESSON)).length} cards` },
  {
    name: "tutor",
    run: async () => {
      let chunks = 0;
      const r = await tutorReply({
        history: [{ role: "user", content: "In two sentences: why is volatile not enough to share a flag with an ISR on a multi-core MCU?" }],
        lesson: LESSON,
        onText: () => void chunks++,
      });
      return `${r.text.length} chars in ${chunks} chunks${r.refused ? " (refused)" : ""}`;
    },
  },
  {
    name: "design_review",
    run: async () => {
      const r = await reviewDesign({
        title: "Sensor hub firmware",
        brief: "Design firmware that samples three I2C sensors at 100 Hz and streams results over BLE.",
        givens: ["Cortex-M4 at 64 MHz", "One I2C bus"],
        durationMin: 15,
        sections: [
          {
            id: "arch",
            title: "Architecture",
            answer: "A timer ISR triggers DMA-driven I2C reads; a task packs samples into a ring buffer that the BLE task drains.",
          },
        ],
        diagram: "Sensors -> MCU: I2C\nMCU -> Phone: BLE",
        rubric: [{ id: "r1", section: "arch", label: "Uses DMA or interrupts rather than polling" }],
      });
      return `${r.items.length} rubric items scored`;
    },
  },
  {
    name: "source_lesson",
    run: async () => {
      const r = await explainSource({
        owner: "example",
        repo: "uart",
        sha: "0".repeat(40),
        path: "uart.c",
        language: "c",
        start: 1,
        end: 5,
        numbered: SOURCE,
      });
      return `source lesson: ${JSON.stringify(r).length} chars`;
    },
  },
];

async function main() {
  if (!process.argv.includes("--yes-spend-money")) {
    console.error("Refusing to run: this calls the paid Anthropic API. Re-run with --yes-spend-money.");
    process.exit(2);
  }
  if (aiMode() !== "live") {
    console.error(`AI mode is "${aiMode()}", not "live": set ANTHROPIC_API_KEY and AI_MOCK=0.`);
    process.exit(2);
  }
  console.log(`model ${env().ANTHROPIC_MODEL}, monthly budget $${env().AI_MONTHLY_BUDGET_USD}`);
  const started = new Date();
  let failed = 0;
  for (const c of checks) {
    const t0 = Date.now();
    try {
      const detail = await c.run();
      console.log(`PASS ${c.name.padEnd(14)} ${((Date.now() - t0) / 1000).toFixed(1)}s  ${detail}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${c.name.padEnd(14)} ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
    }
  }
  const rows = await db().select().from(aiUsage).where(gt(aiUsage.createdAt, started));
  const cost = rows.reduce((s, r) => s + Number(r.costUsd), 0);
  console.log(`\n${rows.length} ai_usage rows recorded, total $${cost.toFixed(4)}`);
  for (const r of rows) {
    console.log(`  ${r.feature.padEnd(14)} ${r.model} in=${r.inputTokens} out=${r.outputTokens} stop=${r.stopReason} $${Number(r.costUsd).toFixed(4)}`);
  }
  await closeDb();
  process.exit(failed ? 1 : 0);
}

void main();
