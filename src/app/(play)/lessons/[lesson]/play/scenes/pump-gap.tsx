"use client";

import { useState } from "react";
import { ASLEEP, EARLIEST, LATEST, LOOK, outcome, type Outcome } from "@/lib/play/pump-model";
import { Inline } from "../inline";

const ms = (tenths: number) => (tenths / 10).toFixed(1);
const at = (t: number) => `${((t - EARLIEST) / (LATEST - EARLIEST)) * 100}%`;

const SAYS: Record<Outcome, string> = {
  there: "The answer is already there when the program looks. It doesn't sleep at all.",
  lost: "It looked too early, and it isn't asleep yet. The answer wakes nobody. It sleeps until the watchdog comes: **reset**.",
  held: "The answer lands in the gap, but it's **held back** until the program sleeps, and then wakes it at once. The answer comes as an **interrupt**, a signal that breaks in. The fix switches interrupts off from the look to the sleep.",
  wakes: "The program is asleep, and the answer wakes it. That's the normal pass.",
};

/** Drag the answer's arrival over the look and the sleep, with and without the fix. */
export function FindTheGap() {
  const [t, setT] = useState(40);
  const [fixed, setFixed] = useState(false);
  const now = outcome(t, fixed);
  const lost = now === "lost";

  return (
    <div className="flex flex-col gap-3">
      <div>
        {/* The slider's thumb is 1rem wide, so its middle travels from 0.5rem to 100% - 0.5rem. */}
        <div className="mx-2">
          <div className="relative h-20 rounded-xl bg-surface-2 text-sm" aria-hidden>
            <span className="absolute top-2 left-0 flex h-8 items-center justify-center rounded bg-muted text-bg" style={{ width: at(LOOK) }}>
              works
            </span>
            <span className={`absolute top-2 h-8 ${fixed ? "bg-accent" : "bg-danger"}`} style={{ left: at(LOOK), width: `calc(${at(ASLEEP)} - ${at(LOOK)})` }} />
            <span className="absolute top-2 right-0 flex h-8 items-center justify-center rounded bg-accent-soft" style={{ left: at(ASLEEP) }}>
              asleep
            </span>
            <span className={`absolute inset-y-0 border-l-2 border-dashed ${lost ? "border-danger" : "border-text"}`} style={{ left: at(t) }} />
            <span className="absolute bottom-1 font-semibold" style={t > 35 ? { right: `calc(100% - ${at(t)} + 6px)` } : { left: `calc(${at(t)} + 6px)` }}>
              answer
            </span>
          </div>
        </div>
        <input
          type="range"
          min={EARLIEST}
          max={LATEST}
          value={t}
          onChange={(e) => setT(Number(e.target.value))}
          aria-label="When the answer arrives"
          aria-valuetext={`At ${ms(t)} milliseconds: ${lost ? "reset" : "no reset"}`}
          className="h-11 w-full accent-accent"
          data-testid="gap-slider"
        />
      </div>
      <p className="flex justify-between gap-2 font-semibold">
        <span>The answer arrives at {ms(t)} ms</span>
        <span className={lost ? "text-danger" : "text-accent"} data-testid="gap-outcome">
          {lost ? "Reset" : "No reset"}
        </span>
      </p>
      <button type="button" aria-pressed={fixed} className={`btn-secondary min-h-12 border-2 ${fixed ? "border-accent bg-accent-soft" : "border-border"}`} onClick={() => setFixed(!fixed)} data-testid="gap-fix">
        {fixed ? "Fix is on: in the gap, the answer waits" : "Switch the fix on"}
      </button>
      <p role="status" className="min-h-20" data-testid="gap-result">
        <Inline>{SAYS[now]}</Inline>
      </p>
    </div>
  );
}
