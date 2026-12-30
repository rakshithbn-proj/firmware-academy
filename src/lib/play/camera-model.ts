// The gate's table for the camera: two pages of the picture buffer. The pages needn't be neighbours in memory.

export const PAGE = 0x1000;
export const TABLE = [
  { from: 0xfff00000, to: 0x8a410000 },
  { from: 0xfff01000, to: 0x92337000 },
];

/** Where an address from the camera ends up in memory, or null when the gate refuses it. */
export function look(iova: number): number | null {
  const entry = TABLE.find((e) => iova >= e.from && iova < e.from + PAGE);
  return entry ? entry.to + (iova - entry.from) : null;
}
