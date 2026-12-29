"use client";

import { useState } from "react";
import { add, emptyRing, FIRST_JOB, slotOf, take } from "@/lib/play/ring-model";
import { Inline } from "../inline";
import { h, Slots } from "./ring-slots";

const START = { ring: emptyRing, said: "The ring is empty. Add a job." };

/** You're the interrupt handler and the worker: add jobs, take jobs, and see when the ring refuses. */
export function RunTheRing() {
  const [{ ring, said }, set] = useState(START);
  const { head, tail, jobs } = ring;
  const job = FIRST_JOB + head;

  const tapAdd = () => {
    const next = add(ring, job);
    set(
      next
        ? { ring: next, said: `The handler put \`${h(job)}\` in **slot ${slotOf(head)}**. Then \`head\` went up to \`${h(next.head)}\`.` }
        : {
            ring,
            said: `**Refused.** \`head - tail\` is 4, so the ring is full. Writing \`${h(job)}\` now would destroy \`${h(jobs[slotOf(head)]!)}\`, which is still waiting. The driver can send it again later.`,
          },
    );
  };
  const tapTake = () => {
    const next = take(ring);
    set(
      next
        ? { ring: next, said: `The worker ran \`${h(jobs[slotOf(tail)]!)}\` from **slot ${slotOf(tail)}**. Then \`tail\` went up to \`${h(next.tail)}\`, so that slot is free.` }
        : { ring, said: `**Nothing to take.** \`head\` and \`tail\` are both \`${h(tail)}\`, so the ring is empty.` },
    );
  };

  return (
    <div className="flex flex-col gap-3" data-testid="ring-run">
      <Slots ring={ring} />
      <dl className="grid grid-cols-[auto_auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-surface-2 px-3 py-2" data-testid="counters">
        <Counter name="head" value={head} use="next add" />
        <Counter name="tail" value={tail} use="next take" />
      </dl>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-secondary min-h-14 border-2 border-accent text-base" onClick={tapAdd} data-testid="ring-add">
          Add a job
        </button>
        <button type="button" className="btn-secondary min-h-14 border-2 border-accent text-base" onClick={tapTake} data-testid="ring-take">
          Take a job
        </button>
      </div>
      <p role="status" className="min-h-24" data-testid="ring-result">
        <Inline>{said}</Inline>
      </p>
      <p className="text-sm text-muted">
        <Inline>{"`& 3` gives the remainder after dividing by 4. So the slots go 0, 1, 2, 3, then 0 again."}</Inline>
      </p>
      <button type="button" className="btn-secondary self-start" onClick={() => set(START)}>
        Start again
      </button>
    </div>
  );
}

function Counter({ name, value, use }: { name: string; value: number; use: string }) {
  return (
    <>
      <dt className="font-mono">{name}</dt>
      <dd className="font-mono font-semibold">{h(value)}</dd>
      <dd className="text-right text-sm">
        {use}: <span className="font-mono">{h(value)} &amp; 3</span> = slot {slotOf(value)}
      </dd>
    </>
  );
}
