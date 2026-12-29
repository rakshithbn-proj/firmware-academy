"use client";

import { useState } from "react";
import { FIRST, land, SECOND, usedRing } from "@/lib/play/ring-model";
import { Inline } from "../inline";
import { h, Slots } from "./ring-slots";

const LINES = ["h = head;  /* room? */", "slot[h & 3] = *job;", "head = h + 1;"];
const SPOTS = ["Before line 1", "After line 1", "After line 2", "After line 3"];
const WHY = [
  "The second handler is done before the first one starts, so they use two different slots.",
  "Both handlers read `head` as `0x5`, so both use **slot 1**. The first one goes on and writes `0xA6` over `0xA7`.",
  "`0xA6` is in slot 1, but `head` is still `0x5`. So the second handler uses **slot 1** too, and writes `0xA7` over it.",
  "The first handler is done, and `head` is `0x6`. So the second one uses the next slot.",
];

/** Choose where the more urgent handler interrupts the first one's three lines. Both gaps lose a job. */
export function TwoHandlers() {
  const [gap, setGap] = useState<number | null>(null);
  const [found, setFound] = useState<number[]>([]);
  const end = gap === null ? null : land(gap);

  const pick = (to: number) => {
    setGap(to);
    if (land(to).lost && !found.includes(to)) setFound([...found, to]);
  };
  const values = end && [`h = ${h(end.h)}`, `slot ${end.firstSlot} = ${h(FIRST)}`, `head = ${h(end.h + 1)}`];

  return (
    <div className="flex flex-col gap-3" data-testid="ring-two">
      <div role="group" aria-label="The first handler's three lines" className="flex flex-col gap-1 rounded-xl bg-surface-2 p-2">
        {SPOTS.map((spot, i) => (
          <div key={spot} className="flex flex-col gap-1">
            <button
              type="button"
              aria-pressed={gap === i}
              data-testid={`spot-${i}`}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-lg border-2 px-2 text-sm ${gap === i ? "border-accent bg-accent-soft" : "border-dashed border-muted bg-surface"}`}
              onClick={() => pick(i)}
            >
              <span className="font-semibold">
                {gap === i && <span aria-hidden>✓ </span>}
                {spot}
              </span>
              {gap === i && (
                <span className="font-mono text-[13px]">
                  slot {end!.secondSlot} = {h(SECOND)}
                </span>
              )}
            </button>
            {i < LINES.length && (
              <p className="flex justify-between gap-2 px-2 font-mono text-[13px] leading-6 whitespace-pre">
                <code>{LINES[i]}</code>
                {values && <span className="font-semibold">{values[i]}</span>}
              </p>
            )}
          </div>
        ))}
      </div>

      <div role="status" className="min-h-32" data-testid="two-result">
        {end ? (
          <>
            <p className={`font-semibold ${end.lost ? "text-danger" : "text-accent"}`}>
              {end.lost ? `${h(end.lost)} is lost` : "Both jobs are kept"}. head is now {h(end.ring.head)}.
            </p>
            <p>
              <Inline>{`${WHY[gap!]} ${hint(!!end.lost, found.length)}`}</Inline>
            </p>
          </>
        ) : (
          <p>
            <Inline>{"The ring is empty and `head` is `0x5`. Tap where the second handler lands."}</Inline>
          </p>
        )}
      </div>
      {/* Below the result: the explanation has to stay in view on a phone. */}
      <Slots ring={end?.ring ?? usedRing} />
      <button
        type="button"
        className="btn-secondary self-start"
        onClick={() => {
          setGap(null);
          setFound([]);
        }}
      >
        Start again
      </button>
    </div>
  );
}

function hint(lost: boolean, found: number) {
  if (found === 2) return "You've found **both gaps**.";
  return lost ? "One more spot loses a job." : "Try another spot.";
}
