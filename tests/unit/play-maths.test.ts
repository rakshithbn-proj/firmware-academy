import { describe, expect, it } from "vitest";
import { heater, lamp, level, START } from "@/lib/play/heat-model";
import { inside, shortHeader, timeInside } from "@/lib/play/link-model";
import { cutError, floatClock } from "@/lib/play/tick-model";

describe("the link", () => {
  it("keeps a message inside for 2, 5, 10 and 20 ms", () => {
    expect([0.5, 0.8, 0.9, 0.95].map((f) => Math.round(timeInside(f)))).toEqual([2, 5, 10, 20]);
  });
  it("has 1.5 and 19 messages inside", () => {
    expect([inside(600, timeInside(0.6)), inside(950, timeInside(0.95))].map((n) => Math.round(n * 10) / 10)).toEqual([1.5, 19]);
  });
  it("is quick again with a short header", () => {
    expect(shortHeader(0.95).full).toBeCloseTo(0.65, 2);
    expect(Math.round(shortHeader(0.95).ms)).toBe(2);
  });
});

it("runs the float clock as wrong as the lesson says", () => {
  const wrong = (hours: number) => floatClock(hours * 36_000) - hours * 3600;
  expect(Math.round(wrong(1))).toBe(1);
  expect(Math.round(wrong(24) / 60)).toBe(12);
  expect(wrong(100) / 3600).toBeCloseTo(-3.6, 1);
  expect(cutError(3_600_000)).toBeCloseTo(0.34, 2);
});

it("gets 0.3 s right only when it subtracts the ticks first", () => {
  const [a, b, tenth] = [3_600_000, 3_600_003, Math.fround(0.1)];
  expect(Math.fround(b * tenth) - Math.fround(a * tenth)).toBe(0.3125);
  expect(Math.fround((b - a) * tenth)).toBeCloseTo(0.3, 6);
});

it("reads the register's start value as heater on, lamp off, level 3", () => {
  expect([heater(START), lamp(START), level(START)]).toEqual([1, 0, 3]);
  expect(level(START | (4 << 4))).toBe(7);
  expect((START & ~(7 << 4)) | (5 << 4)).toBe(0x51);
});
