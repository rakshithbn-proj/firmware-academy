// The ring in "Four slots, no lock": four slots and two counters that only go up.

const SLOTS = 4;
export const FIRST_JOB = 0xa1;

/** `jobs[i]` is what's written in slot i. A freed slot still holds its old job. */
export type Ring = { head: number; tail: number; jobs: (number | null)[] };

export const emptyRing: Ring = { head: 0, tail: 0, jobs: [null, null, null, null] };

export const slotOf = (count: number) => count & (SLOTS - 1);

/** Is the job in this slot still waiting to run? */
export const isWaiting = ({ head, tail }: Ring, slot: number) => slotOf(slot - tail) < head - tail;

/** The interrupt handler adds a job, or gets null: the ring is full. */
export function add(ring: Ring, job: number): Ring | null {
  if (ring.head - ring.tail === SLOTS) return null;
  return { ...ring, head: ring.head + 1, jobs: ring.jobs.with(slotOf(ring.head), job) };
}

/** The worker runs the oldest job and frees its slot, or gets null: the ring is empty. */
export function take(ring: Ring): Ring | null {
  return ring.head === ring.tail ? null : { ...ring, tail: ring.tail + 1 };
}
