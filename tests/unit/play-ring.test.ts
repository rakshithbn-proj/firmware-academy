import { describe, expect, it } from "vitest";
import { add, emptyRing, FIRST, isWaiting, land, SECOND, slotOf, take, usedRing } from "@/lib/play/ring-model";

describe("the ring of four slots", () => {
  it("refuses a fifth job and a take from an empty ring, and uses the slots in turn", () => {
    expect(take(emptyRing)).toBeNull();
    let ring = emptyRing;
    for (const job of [0xa1, 0xa2, 0xa3, 0xa4]) ring = add(ring, job)!;
    expect(ring).toEqual({ head: 4, tail: 0, jobs: [0xa1, 0xa2, 0xa3, 0xa4] });
    expect(add(ring, 0xa5)).toBeNull();

    ring = take(ring)!;
    expect(ring.jobs[0]).toBe(0xa1); // freed, not erased
    expect([0, 1, 2, 3].map((s) => isWaiting(ring, s))).toEqual([false, true, true, true]);
    expect(slotOf(ring.head)).toBe(0);
    ring = add(ring, 0xa5)!;
    expect(ring).toEqual({ head: 5, tail: 1, jobs: [0xa5, 0xa2, 0xa3, 0xa4] });
    expect([0, 1, 2, 3].every((s) => isWaiting(ring, s))).toBe(true);
  });

  it("loses a job in both gaps, and in neither spot outside them", () => {
    expect([0, 1, 2, 3].map((s) => isWaiting(usedRing, s))).toEqual([false, false, false, false]);
    expect([0, 1, 2, 3].map((gap) => land(gap).lost)).toEqual([null, SECOND, FIRST, null]);
    expect([0, 1, 2, 3].map((gap) => land(gap).ring.head)).toEqual([7, 6, 6, 7]);
    expect([0, 1, 2, 3].map((gap) => [land(gap).firstSlot, land(gap).secondSlot])).toEqual([[2, 1], [1, 1], [1, 1], [1, 2]]);
  });
});
