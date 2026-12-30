// The guessing game in "The sort that made it faster": guess the same as last time.

export const MIXED = [0xc4, 0x12, 0xf1, 0x30, 0x9a, 0xe0, 0x05, 0x47];
export const SORTED = MIXED.toSorted((a, b) => a - b);

export const isBright = (p: number) => p >= 0x80;

/** What the processor guesses for pixel `i`. Before the first one it guesses dark. */
export const guessFor = (pixels: number[], i: number) => i > 0 && isBright(pixels[i - 1]);

/** Wrong guesses in the first `n` pixels. */
export const wrongGuesses = (pixels: number[], n = pixels.length) =>
  pixels.slice(0, n).filter((p, i) => guessFor(pixels, i) !== isBright(p)).length;
