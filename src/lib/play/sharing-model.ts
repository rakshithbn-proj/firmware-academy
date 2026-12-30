// Two cores and the lines that hold their counters. A core that writes needs the only copy.

export const A = 0x1000;
const LINE = 0x40;
const lineOf = (address: number) => Math.floor(address / LINE);

export type State = {
  b: number;
  /** Which core has each line: the one with `a`, and the one with `b` (the same line when they share). */
  owner: Partial<Record<number, 0 | 1>>;
  counts: [number, number];
  moves: number;
};

export const start = (b: number): State => ({ b, owner: {}, counts: [0, 0], moves: 0 });

export const shared = ({ b }: State) => lineOf(A) === lineOf(b);

export const holder = (s: State, counter: 0 | 1) => s.owner[lineOf(counter === 0 ? A : s.b)];

/** The core adds 1 to its own counter. It's a move when the other core had the line. */
export function add(s: State, core: 0 | 1): State {
  const line = lineOf(core === 0 ? A : s.b);
  const moved = s.owner[line] !== undefined && s.owner[line] !== core;
  const counts: [number, number] = [...s.counts];
  counts[core]++;
  return { ...s, counts, owner: { ...s.owner, [line]: core }, moves: s.moves + Number(moved) };
}
