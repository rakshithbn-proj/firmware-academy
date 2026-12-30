import { describe, expect, it } from "vitest";
import { CULPRIT, found, middle, outcome, SEARCH, test } from "@/lib/play/pump-model";

describe("the pump's loop", () => {
  it("only loses an answer between the look and the sleep", () => {
    expect([29, 30, 31, 32].map((t) => outcome(t, false))).toEqual(["there", "lost", "lost", "wakes"]);
    expect([29, 30, 31, 32].map((t) => outcome(t, true))).toEqual(["there", "held", "held", "wakes"]);
  });
  it("finds the change in seven tests", () => {
    let s = SEARCH;
    const tried = [];
    while (!found(s)) {
      tried.push(middle(s));
      s = test(s);
    }
    expect(tried).toEqual([64, 96, 80, 72, 76, 74, 73]);
    expect(s).toEqual({ good: CULPRIT - 1, bad: CULPRIT, tests: 7 });
  });
  it("has the odds the lesson quotes for a test that fails 1 time in 20", () => {
    expect(0.95 ** 20).toBeCloseTo(0.36, 2);
    expect(0.95 ** 100).toBeLessThan(0.01);
  });
});
