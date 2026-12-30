import { describe, expect, it } from "vitest";
import { isBright, MIXED, SORTED, wrongGuesses } from "@/lib/play/bright-model";

describe("guessing the same as last time", () => {
  it("is wrong 6 times on mixed pixels, and once on sorted ones in either direction", () => {
    expect(wrongGuesses(MIXED)).toBe(6);
    expect(wrongGuesses(SORTED)).toBe(1);
    // Brightest first starts with one extra miss, because the very first guess is dark.
    expect(wrongGuesses(SORTED.toReversed())).toBe(2);
    expect(MIXED.filter(isBright)).toHaveLength(4);
  });
});
