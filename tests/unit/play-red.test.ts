import { describe, expect, it } from "vitest";
import { columnTurns, sectors, used } from "@/lib/play/red-model";

describe("one number out of every pixel", () => {
  it("costs more sectors the further apart the numbers are", () => {
    expect([4, 8, 0x10, 0x20, 0x40].map(sectors)).toEqual([4, 8, 16, 32, 32]);
    expect([4, 0x40].map(used)).toEqual([100, 12.5]);
  });
  it("a column takes one turn only if every row starts in another bank", () => {
    expect([32, 33, 64, 65, 72].map(columnTurns)).toEqual([32, 1, 32, 1, 8]);
  });
});
