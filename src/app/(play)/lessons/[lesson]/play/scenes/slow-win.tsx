"use client";

import { useState } from "react";
import { PROFILE, TOTAL, without } from "@/lib/play/slow-model";
import { Inline } from "../inline";

const SAYS: Record<string, string> = {
  strlen: "**63 ms**, the best of the three. The biggest pile is the most you can win. So start here.",
  checksum: "**71 ms**. That's worth something, but you'd need a much cleverer checksum, and you'd still win less than with `strlen`.",
  clean: "**103 ms**. A week of work on this one, and nobody would notice.",
};

/** Take one function away completely, and see the time that's left. */
export function WhatYouWin() {
  const [gone, setGone] = useState<string | null>(null);
  const left = gone ? without(PROFILE.find((f) => f.name === gone)!.share) : Math.round(TOTAL);

  return (
    <div className="flex flex-col gap-3">
      <p className="flex justify-between gap-2 font-semibold">
        <span>The report takes</span>
        <span data-testid="win-left">{left} ms</span>
      </p>
      <div className="h-10 overflow-hidden rounded-xl bg-surface-2" aria-hidden>
        <span className="block h-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(left / TOTAL) * 100}%` }} />
      </div>
      <div className="flex flex-col gap-2">
        {PROFILE.map((f) => (
          <button key={f.name} type="button" aria-pressed={gone === f.name} className={`btn-secondary min-h-12 justify-between border-2 ${gone === f.name ? "border-accent bg-accent-soft" : "border-border"}`} onClick={() => setGone(f.name)} data-testid={`win-${f.name}`}>
            <span>{f.name} takes no time</span>
            <span className="text-muted">now {Math.round(f.share)} %</span>
          </button>
        ))}
      </div>
      <p role="status" className="min-h-20" data-testid="win-result">
        <Inline>{gone ? SAYS[gone] : "113 ms, with everything as it is."}</Inline>
      </p>
    </div>
  );
}
