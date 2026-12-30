// A warp's turns at an if, and how many warps fit on one core. Limits: NVIDIA compute capability 8.0, 256 threads per block.

export const WARP = 32;

export const SPLITS: { label: string; goes: (thread: number) => boolean }[] = [
  { label: "`i % 2 == 0`", goes: (i) => i % 2 === 0 },
  { label: "`i < 48`", goes: (i) => i < 48 },
  { label: "`i < 32`", goes: (i) => i < 32 },
];

/** Turns warp number w needs for an if and its else: one if all its threads agree, otherwise two. */
export function turns(goes: (thread: number) => boolean, w: number): number {
  return new Set(Array.from({ length: WARP }, (_, i) => goes(w * WARP + i))).size;
}

const REGISTERS = 0x10000;
/** Registers one warp takes: 32 threads, rounded up to the next 0x100. */
export const perWarp = (perThread: number) => Math.ceil((perThread * WARP) / 0x100) * 0x100;
/** Warps on one core: at most 64, and they come in blocks of 8. */
export const warpsThatFit = (perThread: number) => Math.min(8, Math.floor(REGISTERS / perWarp(perThread) / 8)) * 8;
