// Response-time analysis for tasks sorted by priority, highest first. Times in ms. Same as the C code in the written lesson, without blocking.

export type Task = { name: string; work: number; every: number; /** How late it may start. */ jitter?: number };

export const MOTOR: Task = { name: "Motor", work: 1, every: 4 };
export const SENSOR: Task = { name: "Sensor", work: 2, every: 6 };
export const REPORT: Task = { name: "Report", work: 3, every: 12 };
export const CAN: Task = { name: "CAN", work: 1, every: 10 };

/** When task i is done at the latest, and the guesses on the way there. Stops once it's late. */
export function worstCase(tasks: Task[], i: number): { done: number; tries: number[] } {
  const { work, every, jitter = 0 } = tasks[i];
  const tries = [work];
  for (;;) {
    const w = tries[tries.length - 1];
    const next = tasks.slice(0, i).reduce((sum, t) => sum + Math.ceil((w + (t.jitter ?? 0)) / t.every) * t.work, work);
    tries.push(next);
    if (next === w || next + jitter > every) return { done: next + jitter, tries };
  }
}
