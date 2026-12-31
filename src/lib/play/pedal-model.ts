// From the pedal to the brake: the longest way through five stages, from the written lesson (Davare et al., 2007).

/** `every`: how often a stage looks, `work`: how long it then needs at most, in ms. `atOnce`: it starts when the one before is done. */
export type Stage = { every: number; work: number; atOnce?: boolean };
export const longest = (stages: Stage[]) => stages.reduce((sum, s) => sum + (s.atOnce ? 0 : s.every) + s.work, 0);

export const FIRST: Stage[] = [
  { every: 2, work: 0.5 },
  { every: 5, work: 1 },
  { every: 10, work: 4 },
  { every: 5, work: 1 },
  { every: 1, work: 0.5 },
];
const change = (stages: Stage[], at: number, to: Partial<Stage>) => stages.map((s, i) => (i === at ? { ...s, ...to } : s));
export const FASTER_CODE = change(FIRST, 2, { work: 2 });
export const AT_ONCE = change(change(FIRST, 2, { atOnce: true }), 3, { atOnce: true });
/** A year later: calculation and second message every 20 ms, and the calculation takes 8 ms. */
export const LATER = change(change(FIRST, 2, { every: 20, work: 8 }), 3, { every: 20 });
export const LATER_AT_ONCE = change(LATER, 2, { atOnce: true });
