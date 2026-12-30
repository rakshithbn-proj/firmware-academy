import { describe, expect, it } from "vitest";
import { call, DEEPEST, EMPTY, overflowed, painted, returnAll } from "@/lib/play/gain-model";

const calls = (n: number) => Array.from({ length: n }).reduce<typeof EMPTY>((s) => call(s), EMPTY);

describe("the painted stack", () => {
  it("still shows the deepest moment after everything has returned", () => {
    const s = call(returnAll(calls(3)));
    expect(s).toEqual({ depth: 1, deepest: 3 });
    expect(painted(s)).toBe(2);
  });
  it("has no paint left one call before it reaches gain", () => {
    expect([painted(calls(4)), overflowed(calls(4))]).toEqual([0, false]);
    expect([painted(calls(5)), overflowed(calls(5))]).toEqual([0, true]);
    expect(calls(9).depth).toBe(DEEPEST);
  });
});
