import { describe, expect, it } from "vitest";
import { finished } from "@/lib/play/fence-model";

describe("job numbers that start again at 0", () => {
  it("knows what's done across the wrap, where a plain >= doesn't", () => {
    expect(finished(1, 0xffffffff)).toBe(true);
    expect(1 >= 0xffffffff).toBe(false);
    expect(finished(0xffffffff, 1)).toBe(false);
    expect([finished(88214, 88215), finished(88215, 88215)]).toEqual([false, true]);
  });
});
