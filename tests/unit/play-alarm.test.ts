import { describe, expect, it } from "vitest";
import { LIMIT, OFF_FROM, us, wait } from "@/lib/play/alarm-model";

describe("the power alarm's wait", () => {
  it("is 0.07 µs with interrupts on, and what's left of the 20 µs when they're off", () => {
    expect([0, 499, 2500, 3000].map((t) => us(wait(t)))).toEqual(["0.07", "0.07", "0.07", "0.07"]);
    expect(us(wait(700))).toBe("18.07"); // the film
    expect(us(wait(OFF_FROM))).toBe("20.07"); // the worst case
    expect(wait(1500)).toBeGreaterThan(LIMIT);
    expect(wait(1600)).toBeLessThan(LIMIT);
    expect(us(700)).toBe("7");
  });
});
