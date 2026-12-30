import { describe, expect, it } from "vitest";
import { EARLY, interrupt, LAST, left, type Thing } from "@/lib/play/remove-model";

const outcomes = (order: Thing[]) => [0, 1, 2, 3].map((n) => interrupt(left(order, n)));

describe("removing the driver", () => {
  it("is safe when the interrupt was taken last", () => {
    expect(outcomes(LAST)).toEqual(["handled", "quiet", "quiet", "quiet"]);
  });
  it("runs a handler without a clock when the interrupt was taken before it", () => {
    expect(outcomes(EARLY)).toEqual(["handled", "frozen", "quiet", "quiet"]);
  });
});
