// The driver leaves. What was taken last is given back first, and an interrupt arrives after every step.

export type Thing = "memory" | "clock" | "interrupt";

/** The order in which probe takes things. */
export const LAST: Thing[] = ["memory", "clock", "interrupt"];
export const EARLY: Thing[] = ["memory", "interrupt", "clock"];

/** What's still there after `given` steps. */
export const left = (order: Thing[], given: number): Thing[] => order.slice(0, order.length - given);

export type Outcome = "handled" | "frozen" | "quiet";

/** An interrupt arrives now: the handler needs the clock, and doesn't run at all once the interrupt is given back. */
export function interrupt(still: Thing[]): Outcome {
  if (!still.includes("interrupt")) return "quiet";
  return still.includes("clock") ? "handled" : "frozen";
}
