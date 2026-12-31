import { describe, expect, it } from "vitest";
import { BALANCE, busy, COPY_IN, LOOP } from "@/lib/play/roof-model";

describe("the loop on paper", () => {
  it("matches the times the lesson shows", () => {
    expect(LOOP.calculate).toBeCloseTo(0.007, 3);
    expect(LOOP.move).toBeCloseTo(0.52, 2);
    expect(COPY_IN).toBeCloseTo(21.5, 1);
    expect(BALANCE).toBeCloseTo(12.5, 1);
  });
  it("keeps only one side busy, except at the balance", () => {
    expect(busy(2 / 12).calculate).toBeCloseTo(1.3, 1);
    expect(busy(50)).toMatchObject({ calculate: 100 });
    expect(busy(50).memory).toBeCloseTo(25, 0);
  });
});
