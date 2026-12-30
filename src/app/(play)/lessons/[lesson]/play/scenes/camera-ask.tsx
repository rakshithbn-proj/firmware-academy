"use client";

import { useState } from "react";
import { hex } from "@/lib/play/address";
import { look, TABLE } from "@/lib/play/camera-model";
import { Inline } from "../inline";

const h = (n: number) => `0x${hex(n, 8)}`;
const TRIES = [
  { iova: 0xfff00040, says: "It's in the first page." },
  { iova: 0xfff01000, says: "It's in the second page. In memory, the two pages are **far apart**. The camera doesn't notice: for it, the buffer is one piece." },
  { iova: 0xfff02000, says: "The buffer has ended just before it. There's no third page in the table." },
  { iova: 0x8a410000, says: "That's where the picture really is. But the gate looks up **every** address, and this one isn't in the table." },
];

/** Four addresses from the camera, looked up in a table of two pages. */
export function AskTheGate() {
  const [at, setAt] = useState<number | null>(null);
  const one = at === null ? null : TRIES[at];
  const to = one && look(one.iova);

  return (
    <div className="flex flex-col gap-3">
      <table className="w-full rounded-xl bg-surface-2 text-center">
        <thead className="text-sm text-muted">
          <tr>
            <th className="py-1.5 font-semibold">The camera&apos;s address</th>
            <th className="py-1.5 font-semibold">is really</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {TABLE.map((e) => {
            const hit = one && to !== null && look(one.iova) === e.to + (one.iova - e.from);
            return (
              <tr key={e.from} className={hit ? "bg-accent-soft font-semibold" : ""}>
                <td className="py-1.5">{h(e.from)}</td>
                <td className="py-1.5">{h(e.to)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="grid grid-cols-2 gap-2">
        {TRIES.map((t, i) => (
          <button key={t.iova} type="button" aria-pressed={at === i} className={`btn-secondary min-h-12 border-2 font-mono ${at === i ? "border-accent bg-accent-soft" : "border-border"}`} onClick={() => setAt(i)} data-testid={`ask-${i}`}>
            {h(t.iova)}
          </button>
        ))}
      </div>
      <div role="status" className="min-h-28" data-testid="ask-result">
        {one ? (
          <>
            <p className={`font-semibold ${to === null ? "text-danger" : "text-accent"}`}>{to === null ? "Refused" : `Goes to ${h(to)}`}</p>
            <p>
              <Inline>{one.says}</Inline>
            </p>
          </>
        ) : (
          <p>Tap an address for the camera to write to.</p>
        )}
      </div>
    </div>
  );
}
