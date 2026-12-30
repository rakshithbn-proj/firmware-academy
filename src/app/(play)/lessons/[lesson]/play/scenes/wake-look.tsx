"use client";

import { useState } from "react";
import { Inline } from "../inline";

const PARTS = [
  { name: "Queue", shows: "4 commands waiting", bad: false, says: "The driver has done its part. The job's commands are here, and nobody has fetched them." },
  { name: "Doorbell", shows: "rung once", bad: false, says: "The driver has rung. So the GPU could know that there's work." },
  { name: "Command processor", shows: "0, 0, 0, 0", bad: true, says: "Its firmware has a counter that goes up **all the time** while it runs. You look four times: always 0." },
  { name: "Cores", shows: "nothing to do", bad: false, says: "All of them are fine, and idle. They haven't been given any work." },
];

/** Look at each part of the GPU right after waking. */
export function LookAtEach() {
  const [seen, setSeen] = useState<number[]>([]);
  const last = seen.at(-1);
  return (
    <div className="flex flex-col gap-2">
      {PARTS.map((p, i) => {
        const open = seen.includes(i);
        return (
          <button key={p.name} type="button" aria-pressed={last === i} className={`btn-secondary min-h-12 justify-between border-2 ${open && p.bad ? "border-danger" : last === i ? "border-accent" : "border-border"}`} onClick={() => setSeen([...seen.filter((s) => s !== i), i])} data-testid={`look-${i}`}>
            <span>{p.name}</span>
            <span className={open ? "font-mono" : "text-muted"}>{open ? p.shows : "look"}</span>
          </button>
        );
      })}
      <p role="status" className="mt-1 min-h-20" data-testid="look-says">
        <Inline>{last === undefined ? "Four parts, in the order of the job's way." : PARTS[last].says}</Inline>
      </p>
    </div>
  );
}
