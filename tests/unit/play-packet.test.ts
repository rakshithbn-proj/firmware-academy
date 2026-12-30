import { describe, expect, it } from "vitest";
import { FIRST, map, send, unmap, write } from "@/lib/play/packet-model";

describe("the packet buffer", () => {
  it("sends the new packet when it's written before the map", () => {
    expect(send(map(write(FIRST))).sent).toBe(2);
  });
  it("sends the old one when it's written after the map", () => {
    const p = send(write(map(write(FIRST))));
    expect([p.cache, p.memory, p.sent]).toEqual([3, 2, 2]);
    expect(send(map(unmap(p))).sent).toBe(3);
  });
});
