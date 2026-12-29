// The two threads of lesson 5, one line at a time, and the picture of its 10,000 tries.

export type Thread = "A" | "B";
/** `line` is how many of its two lines a thread has run: check, then mark. `buffer` is what its check found. */
export type Pool = Record<Thread, { line: 0 | 1 | 2; buffer: number | null }>;

export const BUFFERS = [0, 1, 2, 3];
const IN_USE = [0, 1];
export const START: Pool = { A: { line: 0, buffer: null }, B: { line: 0, buffer: null } };

export const other = (who: Thread): Thread => (who === "A" ? "B" : "A");
export const takenBefore = (buffer: number) => IN_USE.includes(buffer);

/** The threads that have marked a buffer. Two of them is the bug. */
export function ownersOf(pool: Pool, buffer: number): Thread[] {
  return (["A", "B"] as const).filter((t) => pool[t].line === 2 && pool[t].buffer === buffer);
}

/** One thread runs its next line. The mark goes on the buffer its check found, without looking again. */
export function step(pool: Pool, who: Thread): Pool {
  const { line, buffer } = pool[who];
  if (line === 2) return pool;
  if (line === 1) return { ...pool, [who]: { line: 2, buffer } };
  const free = BUFFERS.find((b) => !takenBefore(b) && !ownersOf(pool, b).length)!;
  return { ...pool, [who]: { line: 1, buffer: free } };
}

export const COLUMNS = 200;
export const TRIES = 10_000;

/** `count` different squares out of 10,000, scattered the same way every time (a full-period generator). */
export function scatter(count: number): { x: number; y: number }[] {
  let at = 4321;
  return Array.from({ length: count }, () => {
    at = (at * 7621 + 2113) % TRIES;
    return { x: at % COLUMNS, y: Math.floor(at / COLUMNS) };
  });
}
