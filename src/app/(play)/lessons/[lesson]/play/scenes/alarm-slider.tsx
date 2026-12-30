"use client";

import { useState } from "react";
import { ENTRY, LIMIT, OFF_FROM, OFF_TO, us, wait } from "@/lib/play/alarm-model";
import { Inline } from "../inline";

const END = 3000;
const at = (t: number) => `${(t / END) * 100}%`;

/** Drag the moment the alarm rings along the time line, and see how long it waits. */
export function MoveTheAlarm() {
  const [t, setT] = useState(100);
  const w = wait(t);
  const late = w > LIMIT;
  const held = w > ENTRY;

  return (
    <div className="flex flex-col gap-4">
      <div>
        {/* The slider's thumb is 1rem wide, so its middle travels from 0.5rem to 100% - 0.5rem. */}
        <div className="mx-2">
          <p className="mb-1 text-sm text-muted">The logger has interrupts off</p>
          <div className="relative h-24 rounded-xl bg-surface-2" aria-hidden>
            <span className="absolute top-2 h-8 rounded bg-muted" style={{ left: at(OFF_FROM), width: at(OFF_TO - OFF_FROM) }} />
            <span className={`absolute bottom-2 h-8 rounded ${late ? "bg-danger" : "bg-accent"}`} style={{ left: at(t), width: `max(3px, ${at(Math.min(w, END - t))})` }} />
            <span className="absolute inset-y-0 border-l-2 border-dashed border-text" style={{ left: at(t) }} />
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={END}
          step={100}
          value={t}
          onChange={(e) => setT(Number(e.target.value))}
          aria-label="When the alarm rings"
          aria-valuetext={`At ${us(t)} microseconds. It waits ${us(w)}.`}
          className="h-11 w-full accent-accent"
          data-testid="alarm-slider"
        />
        <div className="mx-2 flex justify-between text-sm text-muted" aria-hidden>
          <span>0</span>
          <span>15</span>
          <span>30 µs</span>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-2 px-3 py-2">
          <dt className="text-sm text-muted">The alarm rings at</dt>
          <dd className="text-lg font-semibold">{us(t)} µs</dd>
        </div>
        <div className="rounded-xl bg-surface-2 px-3 py-2" data-testid="alarm-wait">
          <dt className="text-sm text-muted">It waits</dt>
          <dd className={`text-lg font-semibold ${late ? "text-danger" : "text-accent"}`}>{us(w)} µs</dd>
        </div>
      </dl>
      <p role="status" className="min-h-24" data-testid="alarm-result">
        <Inline>
          {!held
            ? "Interrupts are on, so the handler starts at once. **0.07 µs** is what the processor always needs."
            : late
              ? "Interrupts are off, so it waits until 25 µs. **Too late:** the limit is 10."
              : "It still waits until 25 µs, but not much is left of the 20. It's in time, by luck."}
        </Inline>
      </p>
    </div>
  );
}
