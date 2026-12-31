// What a warp's 32 reads cost: sectors of 0x20 bytes from memory, or turns at the 32 banks of shared memory.

const WARP = 32;
const SECTOR = 0x20;
const BANKS = 32;
export const USEFUL = WARP * 4;

/** Sectors that 32 threads touch when each reads 4 bytes, `apart` bytes from the next. */
export const sectors = (apart: number) => new Set(Array.from({ length: WARP }, (_, i) => Math.floor((i * apart) / SECTOR))).size;
/** Share of the fetched bytes that the warp really uses, in percent. */
export const used = (apart: number) => (USEFUL / (sectors(apart) * SECTOR)) * 100;

/** Turns to read 32 numbers of one column, when each row is `width` numbers long. */
export function columnTurns(width: number): number {
  const perBank = Array<number>(BANKS).fill(0);
  for (let row = 0; row < WARP; row++) perBank[(row * width) % BANKS]++;
  return Math.max(...perBank);
}
