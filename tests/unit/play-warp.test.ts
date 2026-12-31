import { describe, expect, it } from "vitest";
import { perWarp, SPLITS, turns, warpsThatFit } from "@/lib/play/warp-model";

describe("warps", () => {
  it("take both ways only when their own threads disagree", () => {
    expect(SPLITS.map((s) => [turns(s.goes, 0), turns(s.goes, 1)])).toEqual([[2, 2], [1, 2], [1, 1]]);
  });
  it("fit as in the written lesson", () => {
    expect([32, 34, 40, 64, 128].map(warpsThatFit)).toEqual([64, 48, 48, 32, 16]);
    expect(perWarp(34)).toBe(0x500);
  });
});
