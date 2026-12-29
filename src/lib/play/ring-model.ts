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

/** The ring after the film: five jobs have come and gone. */
export const usedRing: Ring = { head: 5, tail: 5, jobs: [0xa5, 0xa2, 0xa3, 0xa4] };
export const FIRST = 0xa6;
export const SECOND = 0xa7;

/** The first handler runs three lines, and the second handler adds its job after `gap` of them (0 to 3). */
export function land(gap: number) {
  let ring = usedRing;
  let h = 0;
  let secondSlot = 0;
  const lines = [
    () => (h = ring.head),
    () => (ring = { ...ring, jobs: ring.jobs.with(slotOf(h), FIRST) }),
    () => (ring = { ...ring, head: h + 1 }),
  ];
  for (let done = 0; done <= lines.length; done++) {
    if (done === gap) {
      secondSlot = slotOf(ring.head);
      ring = add(ring, SECOND)!; // only two jobs are added, so there's always room
    }
    lines[done]?.();
  }
  const lost = [FIRST, SECOND].find((job) => !ring.jobs.includes(job)) ?? null;
  return { ring, h, firstSlot: slotOf(h), secondSlot, lost };
}
