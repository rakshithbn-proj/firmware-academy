import { describe, expect, it } from "vitest";
import { averageUa, days, RESISTOR_UA } from "@/lib/play/battery-model";
import { GONE, LIMIT, withShared } from "@/lib/play/land-model";
import { AT_ONCE, FASTER_CODE, FIRST, LATER, LATER_AT_ONCE, longest } from "@/lib/play/pedal-model";
import { architectureMethod } from "@/lib/play/pedal";

describe("from the pedal to the brake", () => {
  it("takes as long as the lesson says", () => {
    expect([FIRST, FASTER_CODE, AT_ONCE, LATER, LATER_AT_ONCE].map(longest)).toEqual([30, 28, 15, 59, 39]);
  });
  it("shows the model's numbers in its table", () => {
    const steps = architectureMethod.screens.find((s) => s.kind === "steps")!;
    const table = steps.code.split("\n").slice(1).map((l) => l.trim().split(/\s+/).slice(-2).map(Number));
    expect(table).toEqual(FIRST.map((s) => [s.every, s.work]));
  });
});

it("lands safely with two pairs, unless one failure in 100 hits both", () => {
  expect(GONE.pair / GONE.one).toBeCloseTo(2, 3);
  expect(1 / GONE.twoPairs / 1e9).toBeCloseTo(2.5, 2);
  expect(GONE.twoPairs).toBeLessThan(LIMIT);
  expect(1 / withShared(0.01) / 1e7).toBeCloseTo(1, 1);
});

it("lasts two years at 2 seconds, and 27 days with the resistor", () => {
  expect([0, 1, 2, 10].map((s) => Math.round(averageUa(s)))).toEqual([4000, 22, 12, 4]);
  expect(days(averageUa(1))).toBeLessThan(730);
  expect(days(averageUa(2))).toBeGreaterThan(730);
  expect(Math.round(days(averageUa(2) + RESISTOR_UA))).toBe(27);
});
