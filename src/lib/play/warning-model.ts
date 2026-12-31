// The warning as it should be, and as it was typed.

export type Inputs = { low: boolean; sinking: boolean; stall: boolean };
export const wanted = (i: Inputs) => (i.low && i.sinking) || i.stall;
export const typed = (i: Inputs) => i.sinking || i.stall;

const yes = true;
const no = false;
/** Tests 1 to 3, as written from the requirement. */
export const FIRST: Inputs[] = [
  { low: yes, sinking: yes, stall: no },
  { low: no, sinking: no, stall: yes },
  { low: no, sinking: no, stall: no },
];
/** Candidates for a fourth test. */
export const FOURTH: Inputs[] = [
  { low: yes, sinking: yes, stall: yes },
  { low: yes, sinking: no, stall: no },
  { low: no, sinking: yes, stall: no },
];
/** Four tests in which each input decides once by itself (MC/DC). */
export const EACH: Inputs[] = [
  { low: yes, sinking: yes, stall: no },
  { low: no, sinking: yes, stall: no },
  { low: yes, sinking: no, stall: no },
  { low: yes, sinking: no, stall: yes },
];
