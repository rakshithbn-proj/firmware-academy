/** One cache line in one core: Modified, Exclusive, Shared or Invalid. */
export type State = "M" | "E" | "S" | "I";
export type Op = "reads" | "writes";
/** `len` is the newest value. Every core that has a copy holds this one. */
export type Line = { states: [State, State]; len: number };

export const START: Line = { states: ["I", "I"], len: 0x0200 };

/** Basic MESI for two cores, as in the table of the written lesson. */
export function act({ states, len }: Line, core: 0 | 1, op: Op): Line {
  const mine = states[core];
  const theirs = states[1 - core];
  const pair = (me: State, them: State): [State, State] => (core === 0 ? [me, them] : [them, me]);

  if (op === "writes") return { states: pair("M", "I"), len: ((len >> 12) % 15 + 1) << 12 }; // 0x1000 to 0xF000, then round again
  if (mine !== "I") return { states, len };
  return { states: theirs === "I" ? pair("E", "I") : pair("S", "S"), len };
}
