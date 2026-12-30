// One pass of the pump's loop, in tenths of a millisecond so the sums stay exact.

/** The program looks for the answer, and is asleep a little later. */
export const LOOK = 30;
export const ASLEEP = 32;
export const EARLIEST = 20;
export const LATEST = 45;

export type Outcome = "there" | "lost" | "held" | "wakes";

/** What an answer that arrives at `at` does. With the fix, one that lands in the gap is held until the program sleeps, and then wakes it. */
export function outcome(at: number, fixed: boolean): Outcome {
  if (at < LOOK) return "there";
  if (at >= ASLEEP) return "wakes";
  return fixed ? "held" : "lost";
}

export const CHANGES = 128;
export const CULPRIT = 73;

/** `good` is the newest change known to be good, `bad` the oldest known to be bad. */
export type Search = { good: number; bad: number; tests: number };

export const SEARCH: Search = { good: 0, bad: CHANGES, tests: 0 };

export const middle = (s: Search) => Math.floor((s.good + s.bad) / 2);
export const found = (s: Search) => s.bad - s.good === 1;

export function test(s: Search): Search {
  const m = middle(s);
  return m >= CULPRIT ? { ...s, bad: m, tests: s.tests + 1 } : { ...s, good: m, tests: s.tests + 1 };
}
