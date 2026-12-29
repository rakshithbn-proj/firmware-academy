import { describe, expect, it } from "vitest";
import { BYTES, layOut, nameAt, read, ROWS, structOf } from "@/lib/play/message";

const field = (layout: ReturnType<typeof layOut>, name: string) => layout.fields.find((f) => f.name === name)!;
/** Offsets of cmd, addr and len, then the size: the same four numbers read from GCC 13.3's output. */
const map = (change: Parameters<typeof structOf>[0], longSize: 4 | 8) => {
  const l = layOut(structOf(change), longSize);
  return [...["cmd", "addr", "len"].map((n) => field(l, n).at), l.size];
};

describe("same message, two readers", () => {
  it("lays the struct out as GCC does for x86-64 (8) and 32-bit RISC-V (4)", () => {
    expect(map({}, 8)).toEqual([0, 8, 16, 24]);
    expect(map({}, 4)).toEqual([0, 4, 8, 12]);
    expect(map({ named: true }, 8)).toEqual([0, 8, 16, 24]);
    expect(map({ named: true }, 4)).toEqual([0, 8, 12, 20]);
    for (const named of [false, true])
      for (const long of [4, 8] as const) expect(map({ u64: true, named }, long)).toEqual([0, 8, 16, 24]);
  });

  it("gives each reader its own numbers", () => {
    const [driver, firmware] = [layOut(structOf(), 8), layOut(structOf(), 4)];
    const values = (l: typeof driver) => l.fields.map((f) => read(BYTES, f));
    expect(values(driver)).toEqual(["0x7", "0x123456000", "0x1000"]);
    expect(values(firmware)).toEqual(["0x7", "0x????????", "0x23456000"]);
    expect(ROWS.map((r) => nameAt(driver, r))).toEqual(["cmd", "gap", "addr", "addr", "len", "gap"]);
    expect(ROWS.map((r) => nameAt(firmware, r))).toEqual(["cmd", "addr", "len", null, null, null]);
  });

  it("still gives a wrong len when packed only removes the gaps", () => {
    const packed = BYTES.filter((b) => b !== "??");
    expect(read(packed, { at: 12, size: 4 })).toBe("0x1000"); // the driver, with an 8-byte addr at 4
    expect(read(packed, { at: 8, size: 4 })).toBe("0x1"); // the firmware, with a 4-byte addr at 4
  });

  it("reads zero as 0x0", () => expect(read(["00", "00"], { at: 0, size: 2 })).toBe("0x0"));
});
