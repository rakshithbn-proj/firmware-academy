import { describe, expect, it } from "vitest";
import { brakes, dangerous, missed, PARTS, share } from "@/lib/play/brake-model";
import { safetyAnalysis } from "@/lib/play/brake";
import { perHour, TARGET } from "@/lib/play/check-model";
import { average, middle } from "@/lib/play/vote-model";
import { EACH, FIRST, FOURTH, typed, wanted } from "@/lib/play/warning-model";
import { letter, timeToSafe } from "@/lib/play/wheel-model";

describe("the brake", () => {
  it("brakes by itself after one failure only if that's the driver chip", () => {
    expect([{ computer: true }, { watchdog: true }, { driver: true }, { computer: true, watchdog: true }].map(brakes)).toEqual([false, false, true, true]);
  });
  it("shows the written lesson's numbers in its table", () => {
    const steps = safetyAnalysis.screens.find((s) => s.kind === "steps")!;
    const table = steps.code.split("\n").slice(1).map((l) => l.trim().split(/\s+/).slice(-2).map(Number));
    expect(table).toEqual(PARTS.map((p) => [Math.round(dangerous(p)), Math.round(missed(p) * 10) / 10]));
    expect(share(PARTS)).toBeCloseTo(0.953, 3);
  });
});

describe("the wheel", () => {
  it("gets the standard's letters", () => {
    expect([letter(3, 4, 3), letter(3, 3, 3), letter(2, 4, 2), letter(1, 4, 2), letter(1, 4, 1), letter(1, 1, 1)]).toEqual(["D", "C", "B", "A", "QM", "QM"]);
  });
  it("is safe in time with 3 checks, not with 8, nor with a slow switch", () => {
    expect([timeToSafe(1), timeToSafe(3), timeToSafe(8), timeToSafe(3, 5, 35), timeToSafe(3, 2, 35)]).toEqual([22, 32, 57, 55, 43]);
  });
});

describe("the warning", () => {
  it("passes the first three tests with the mistake, and fails only for sinking alone", () => {
    expect(FIRST.every((t) => typed(t) === wanted(t))).toBe(true);
    expect(FOURTH.map((t) => typed(t) === wanted(t))).toEqual([true, true, false]);
  });
  it("lets each condition decide once by itself", () => {
    for (const [a, b, name] of [[0, 1, "low"], [0, 2, "sinking"], [2, 3, "stall"]] as const) {
      expect(wanted(EACH[a])).not.toBe(wanted(EACH[b]));
      expect(EACH[b]).toEqual({ ...EACH[a], [name]: !EACH[a][name] });
    }
  });
});

it("needs a check every 20 hours, and is 25 times too bad at 500", () => {
  expect(perHour(20) / TARGET).toBeCloseTo(1);
  expect(perHour(500) / TARGET).toBeCloseTo(25);
});

it("isn't pulled away by one wild sensor", () => {
  expect([[2, 2.1, 50], [2, 2.1, -40], [2, 50, 50]].map(middle)).toEqual([2.1, 2, 50]);
  expect(average([2, 2.1, 50])).toBeCloseTo(18.03);
});
