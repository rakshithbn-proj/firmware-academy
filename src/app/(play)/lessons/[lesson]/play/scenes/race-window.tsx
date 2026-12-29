"use client";

import { useState } from "react";
import { COLUMNS, scatter, TRIES } from "@/lib/play/race-model";
import { Inline } from "../inline";

const ROWS = TRIES / COLUMNS;

/** Measured in the written lesson: two runs of 10,000 tries each. `failed` is the worse run, which the picture shows. */
const CHOICES = [
  { name: "Nothing", rate: "1 to 4", failed: 4, why: "The other thread almost never gets there in time." },
  {
    name: "sched_yield()",
    rate: "47 to 272",
    failed: 272,
    why: "`sched_yield()` tells the system: let the other thread go first. More often now, it gets there in time.",
  },
  {
    name: "100 µs delay",
    rate: "9,992 to 9,994",
    failed: 9994,
    why: "The window stays open for at least 100 µs (microseconds). A **delay** in the right place turns a rare bug into one you can catch.",
  },
];

/** Put something between the check and the mark, and see how many of 10,000 tries fail. */
export function WidenWindow() {
  const [picked, setPicked] = useState<(typeof CHOICES)[number] | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-surface-2 py-2">
        <code className="block px-3 font-mono text-[13px] leading-6 whitespace-pre">{"if (!used[i])   /* check */"}</code>
        <div role="group" aria-label="Inside the window" className="my-1 border-y-2 border-dashed border-accent px-1.5 py-2">
          <p className="mb-1 px-1.5 text-sm font-semibold text-accent">The window. Put in:</p>
          <div className="flex flex-wrap gap-1.5">
            {CHOICES.map((c) => (
              <button
                key={c.name}
                type="button"
                aria-pressed={picked === c}
                className={`min-h-11 grow rounded-xl border-2 px-1.5 text-sm font-semibold whitespace-nowrap ${picked === c ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
                onClick={() => setPicked(c)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <code className="block px-3 font-mono text-[13px] leading-6 whitespace-pre">{"used[i] = 1;    /* mark */"}</code>
      </div>

      <div role="status" className="min-h-26" data-testid="window-result">
        {picked ? (
          <>
            <p className="text-lg font-semibold">
              <span className="text-danger">{picked.rate}</span> of 10,000 tries failed
            </p>
            <p>
              <Inline>{picked.why}</Inline>
            </p>
          </>
        ) : (
          <p>Pick one to run the program 10,000 times.</p>
        )}
      </div>

      <Tries failed={picked?.failed ?? 0} />
      <p className="text-sm text-muted">
        Each square is one try, and red ones failed. Rings mark the odd few out. We measured each choice twice; this is the worse run.
      </p>
      <p className="rounded-xl bg-accent-soft p-3">
        If a delay doesn&apos;t raise the rate, you guessed the <strong>wrong place</strong>.
      </p>
    </div>
  );
}

/** 10,000 squares. The few that differ from the rest get a ring, so four of them can be found. */
function Tries({ failed }: { failed: number }) {
  const mostFail = failed > TRIES / 2;
  const odd = scatter(mostFail ? TRIES - failed : failed);
  const [rest, few, ring] = mostFail
    ? ["fill-danger", "fill-accent", "stroke-accent fill-surface"]
    : ["fill-border", "fill-danger", "stroke-danger fill-surface"];
  return (
    <svg viewBox={`-6 -6 ${COLUMNS + 12} ${ROWS + 12}`} aria-hidden className="w-full rounded-xl border border-border bg-surface" data-testid="tries">
      <defs>
        <pattern id="race-tries" width="1" height="1" patternUnits="userSpaceOnUse">
          <rect width="0.8" height="0.8" className={rest} />
        </pattern>
      </defs>
      <rect width={COLUMNS} height={ROWS} fill="url(#race-tries)" />
      {odd.length < 20 && odd.map(({ x, y }) => <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r="4" className={ring} />)}
      <path d={odd.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("")} className={few} />
    </svg>
  );
}
