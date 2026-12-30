import { describe, expect, it } from "vitest";
import { add, shared, start } from "@/lib/play/sharing-model";

const turns = (b: number) => [0, 1, 0, 1, 0, 1].reduce((s, core) => add(s, core as 0 | 1), start(b));

describe("two counters and their lines", () => {
  it("moves the line on every add after the first when both share it", () => {
    for (const b of [0x1008, 0x1020, 0x1038]) {
      expect(shared(start(b))).toBe(true);
      expect(turns(b).moves).toBe(5);
    }
  });
  it("never moves a line that only one core writes", () => {
    for (const b of [0x1040, 0x1080]) {
      expect(shared(start(b))).toBe(false);
      expect(turns(b)).toMatchObject({ moves: 0, counts: [3, 3] });
    }
  });
});
