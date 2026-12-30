import { describe, expect, it } from "vitest";
import { GOAL, PROFILE, without } from "@/lib/play/slow-model";

describe("what the report could win", () => {
  it("is what the function takes, and no single one is enough", () => {
    expect(PROFILE.map((f) => without(f.share))).toEqual([63, 71, 103]);
    expect(PROFILE.every((f) => without(f.share) > GOAL)).toBe(true);
  });
  it("matches what the second profile's choices say", () => {
    expect(57.3 * (1 - 0.124)).toBeCloseTo(50, 0);
    expect(57.3 * (1 - 0.674)).toBeLessThan(GOAL);
  });
});
