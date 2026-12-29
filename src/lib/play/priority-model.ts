// Three tasks on one core, and the scheduler's rule: the most urgent task that's ready runs. Times are in ms.

/** Most urgent first. */
export const TASKS = ["Guard", "Copy", "Log"] as const;
export type Task = (typeof TASKS)[number];
export type State = "asleep" | "ready" | "waiting" | "done";

const WAKES: Record<Task, number> = { Guard: 1, Copy: 2, Log: 0 };
/** Running time. Log holds the lock for all of its 3 ms. The story ends when Guard gets the lock, so Guard's own work isn't counted. */
const NEEDS = { Copy: 12, Log: 3 };

export type Run = { task: Task; from: number; to: number };
/** `asked` and `got` are when Guard asked for the lock and when it got it. */
export type Moment = { now: number; ran: Run[]; asked?: number; got?: number };
export const START: Moment = { now: 0, ran: [] };

const left = (m: Moment, task: "Copy" | "Log") =>
  m.ran.reduce((ms, r) => (r.task === task ? ms - (r.to - r.from) : ms), NEEDS[task]);

export function stateOf(m: Moment, task: Task): State {
  if (m.now < WAKES[task]) return "asleep";
  if (task === "Guard") return m.asked !== undefined && m.got === undefined ? "waiting" : "ready";
  return left(m, task) ? "ready" : "done";
}

/** `lend` is priority inheritance: while Guard waits, Log counts as high. */
export function mostUrgent(m: Moment, lend = false): Task {
  if (lend && stateOf(m, "Guard") === "waiting") return "Log";
  return TASKS.find((t) => stateOf(m, t) === "ready")!;
}

/** Runs a ready task until it finishes or another task wakes. Guard only asks: when it wakes, Log has the lock. */
export function run(m: Moment, task: Task): Moment {
  if (task === "Guard") return { ...m, asked: m.now };
  const to = Math.min(m.now + left(m, task), ...Object.values(WAKES).filter((t) => t > m.now));
  const next: Moment = { ...m, now: to, ran: [...m.ran, { task, from: m.now, to }] };
  return left(next, "Log") ? next : { ...next, got: to };
}

/** Follows the rule until Guard gets the lock. */
export function schedule(lend: boolean): Moment {
  let m = START;
  while (m.got === undefined) m = run(m, mostUrgent(m, lend));
  return m;
}

export const waited = (m: Moment) => m.got! - m.asked!;
