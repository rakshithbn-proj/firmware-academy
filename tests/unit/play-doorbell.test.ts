import { describe, expect, it } from "vitest";
import { act, START, type Line, type Op } from "@/lib/play/doorbell-model";

const run = (taps: [0 | 1, Op][], from: Line = START) => {
  const seen: Line[] = [];
  for (const [core, op] of taps) seen.push((from = act(from, core, op)));
  return seen;
};
const states = (lines: Line[]) => lines.map((l) => l.states.join(""));

describe("the cache line that holds our job", () => {
  it("follows the table in the written lesson", () => {
    const seen = run([[0, "reads"], [1, "reads"], [0, "writes"], [1, "reads"], [1, "writes"]]);
    expect(states(seen)).toEqual(["EI", "SS", "MI", "SS", "IM"]);
    expect(seen.map((l) => l.len)).toEqual([0x0200, 0x0200, 0x1000, 0x1000, 0x2000]);
  });

  it("writes to an only copy without a word, and reads its own copy in place", () => {
    expect(states(run([[1, "reads"], [1, "writes"], [1, "reads"], [0, "writes"], [0, "reads"]]))).toEqual(["IE", "IM", "IM", "MI", "MI"]);
  });

  it("never runs out of four-digit values", () => {
    const seen = run(Array.from({ length: 16 }, () => [0, "writes"]));
    expect(seen[14].len).toBe(0xf000);
    expect(seen[15].len).toBe(0x1000);
  });
});
