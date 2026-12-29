import { describe, expect, it } from "vitest";
import { ownersOf, scatter, START, step, TRIES, type Thread } from "@/lib/play/race-model";

const run = (order: string) => [...order].reduce((pool, who) => step(pool, who as Thread), START);

describe("the bug that hid when you looked", () => {
  it("gives each thread its own buffer only when one finishes before the other checks", () => {
    for (const order of ["AABB", "BBAA"]) {
      const { A, B } = run(order);
      expect([A.buffer, B.buffer].sort(), order).toEqual([2, 3]);
    }
    for (const order of ["ABAB", "ABBA", "BAAB", "BABA"]) expect(ownersOf(run(order), 2), order).toEqual(["A", "B"]);
  });
  it("ignores a thread that has finished", () => {
    const done = run("AA");
    expect(step(done, "A")).toBe(done);
  });
  it("scatters the failures over different squares", () => {
    const all = scatter(TRIES).map(({ x, y }) => y * 200 + x);
    expect(new Set(all).size).toBe(TRIES);
    expect(Math.max(...all)).toBe(TRIES - 1);
  });
});
