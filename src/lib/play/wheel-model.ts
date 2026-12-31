// ISO 26262: the letter for a dangerous event, and the time from a fault to the safe state. Numbers from the written lesson.

/** How bad (1-3), how often (1-4) and how hard to save (1-3). The sum gives the letter. */
export const letter = (bad: number, often: number, hard: number) => (["QM", "A", "B", "C", "D"] as const)[Math.max(0, bad + often + hard - 6)];

export const LIMIT_MS = 50;
/** A check every `every` ms, `checks` bad ones in a row, one more period to react, then the motor's switch. */
export const timeToSafe = (checks: number, every = 5, switchMs = 12) => checks * every + every + switchMs;
