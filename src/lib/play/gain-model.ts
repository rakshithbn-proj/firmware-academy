// A painted stack of eight words. Each call takes two of them, from the top down. Below the last one lives `gain`.

export const WORDS = 8;
export const PER_CALL = 2;
export const DEEPEST = WORDS / PER_CALL + 1;

/** `depth` calls are open now, `deepest` were open at the worst moment. */
export type Stack = { depth: number; deepest: number };

export const EMPTY: Stack = { depth: 0, deepest: 0 };

export const call = (s: Stack): Stack => {
  const depth = Math.min(s.depth + 1, DEEPEST);
  return { depth, deepest: Math.max(s.deepest, depth) };
};
/** Returning gives the room back, but doesn't paint it again. */
export const returnAll = (s: Stack): Stack => ({ ...s, depth: 0 });

export const painted = (s: Stack) => Math.max(0, WORDS - s.deepest * PER_CALL);
export const overflowed = (s: Stack) => s.deepest * PER_CALL > WORDS;
