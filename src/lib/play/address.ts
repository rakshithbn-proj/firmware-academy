// The bug in "The address that jumped": joining four bytes into a 64-bit address.

/** The four bytes of a 32-bit address, lowest first, as they arrive from the firmware. */
export function bytesOf(address: number): number[] {
  return [0, 8, 16, 24].map((shift) => (address >>> shift) & 0xff);
}

/** `u64 a = b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24`: the join runs in a signed int, then widens. */
export function joinBuggy(b: number[]): bigint {
  // JavaScript's | and << also work on signed 32-bit integers, so this is the same calculation.
  return BigInt.asUintN(64, BigInt(b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)));
}

/** The same join with `(u32)b[3] << 24`: no sign bit, so nothing to spread. */
export function joinFixed(b: number[]): bigint {
  return BigInt.asUintN(32, joinBuggy(b));
}

export function hex(n: number | bigint, digits: number): string {
  return n.toString(16).toUpperCase().padStart(digits, "0");
}
