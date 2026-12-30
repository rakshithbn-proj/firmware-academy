import { describe, expect, it } from "vitest";
import { arrive, invalidate, read, START } from "@/lib/play/stale-model";

describe("the receive buffer's line", () => {
  it("stays old after a message until it's invalidated", () => {
    let line = arrive(read(START));
    expect(line).toEqual({ cache: 0x0200, memory: 0x1000 });
    line = read(line);
    expect(line.cache).toBe(0x0200);
    line = read(invalidate(line));
    expect(line.cache).toBe(0x1000);
  });
  it("goes round before the value gets longer than four digits", () => {
    let line = START;
    for (let i = 0; i < 16; i++) line = arrive(line);
    expect(line.memory).toBe(0x1000);
  });
});
