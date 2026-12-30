import { describe, expect, it } from "vitest";
import { look } from "@/lib/play/camera-model";

describe("the gate in front of the camera", () => {
  it("translates inside the buffer, page by page", () => {
    expect(look(0xfff00000)).toBe(0x8a410000);
    expect(look(0xfff01040)).toBe(0x92337040);
  });
  it("refuses what isn't in the table, even a real address", () => {
    expect([0xfff02040, 0xffefffff, 0x8a410000].map(look)).toEqual([null, null, null]);
  });
});
