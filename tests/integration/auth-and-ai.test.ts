import { count, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { BudgetExceededError, monthToDateSpend, recordUsage, usageSummary } from "@/lib/ai/budget";
import { generateFlashcards, generateLesson, generateQuiz, tutorReply } from "@/lib/ai/features";
import { isLoginBlocked, MAX_FAILURES, recordLoginAttempt, WINDOW_MS } from "@/lib/auth/rate-limit";
import { aiUsage, loginAttempts } from "@/lib/db/schema";
import { closeDb, db, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const CTX = { trackTitle: "T", moduleTitle: "M", title: "SPI", summary: "s", objectives: ["o"], contentMd: "## x" };

describe("login rate limiting", () => {
  it("blocks an IP after too many failures within the window", async () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < MAX_FAILURES - 1; i++) await recordLoginAttempt(db(), ip, false);
    expect(await isLoginBlocked(db(), ip)).toBe(false);
    await recordLoginAttempt(db(), ip, false);
    expect(await isLoginBlocked(db(), ip)).toBe(true);
    expect(await isLoginBlocked(db(), "198.51.100.1")).toBe(false);
    // After the window passes the block lifts.
    expect(await isLoginBlocked(db(), ip, new Date(Date.now() + WINDOW_MS + 1000))).toBe(false);
  });

  it("prunes attempts older than a day", async () => {
    await recordLoginAttempt(db(), "x", false, new Date(Date.now() - 2 * 86_400_000));
    await recordLoginAttempt(db(), "x", true);
    const [{ n }] = await db().select({ n: count() }).from(loginAttempts).where(eq(loginAttempts.ip, "x"));
    expect(n).toBe(1);
  });
});

describe("AI features in mock mode", () => {
  it("generate content without network and record zero-cost usage", async () => {
    expect(await generateLesson(CTX)).toContain("## SPI");
    expect(await generateQuiz(CTX)).toHaveLength(5);
    expect((await generateFlashcards(CTX)).length).toBeGreaterThan(0);
    const rows = await db().select().from(aiUsage);
    expect(rows.map((r) => r.feature).sort()).toEqual(["flashcards", "lesson", "quiz"]);
    expect(rows.every((r) => r.mocked && r.costUsd === 0)).toBe(true);
  });

  it("streams tutor replies in chunks", async () => {
    const deltas: string[] = [];
    const r = await tutorReply({
      history: [{ role: "assistant", content: "stray leading assistant turn" }, { role: "user", content: "What is SPI?" }],
      lesson: CTX,
      onText: (d) => deltas.push(d),
    });
    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.join("")).toBe(r.text);
    expect(r.text).toContain("What is SPI?");
  });
});

describe("AI budget", () => {
  it("sums month-to-date spend and refuses calls past the budget", async () => {
    await recordUsage({ feature: "lesson", model: "claude-opus-5-5", mocked: false, usage: { inputTokens: 1_000_000, outputTokens: 0 } });
    expect(await monthToDateSpend()).toBeCloseTo(4, 5);
    // Last month's usage doesn't count.
    await db().insert(aiUsage).values({ feature: "quiz", model: "m", costUsd: 100, createdAt: new Date("2000-01-01") });
    expect(await monthToDateSpend()).toBeCloseTo(4, 5);

    process.env.AI_MONTHLY_BUDGET_USD = "3";
    const { resetEnvCache } = await import("@/lib/env");
    resetEnvCache();
    try {
      await expect(generateQuiz(CTX)).rejects.toBeInstanceOf(BudgetExceededError);
      const summary = await usageSummary();
      expect(summary.budget).toBe(3);
      expect(summary.byFeature.find((f) => f.feature === "lesson")?.calls).toBe(1);
    } finally {
      delete process.env.AI_MONTHLY_BUDGET_USD;
      resetEnvCache();
    }
  });
});
