import { describe, expect, it } from "vitest";
import { costUsd, priceFor } from "@/lib/ai/pricing";

describe("pricing", () => {
  it("prices Opus 5.5 tokens", () => {
    // 1M in @ $4 + 100k out @ $20 = 4 + 2
    expect(costUsd("claude-opus-5-5", { inputTokens: 1_000_000, outputTokens: 100_000 })).toBeCloseTo(6, 6);
  });
  it("includes cache reads and writes", () => {
    const c = costUsd("claude-opus-5-5", { inputTokens: 0, outputTokens: 0, cacheReadTokens: 1_000_000, cacheWriteTokens: 1_000_000 });
    expect(c).toBeCloseTo(0.2 + 5, 6);
  });
  it("prices unknown models conservatively (at least as expensive as any known model)", () => {
    const unknown = priceFor("claude-future-9");
    expect(unknown.input).toBeGreaterThanOrEqual(priceFor("claude-fable-5-2").input);
    expect(unknown.output).toBeGreaterThanOrEqual(priceFor("claude-fable-5-2").output);
  });
  it("rounds to micro-dollars", () => {
    expect(costUsd("claude-haiku-5-5", { inputTokens: 1, outputTokens: 1 })).toBe(0.000001);
  });
});
