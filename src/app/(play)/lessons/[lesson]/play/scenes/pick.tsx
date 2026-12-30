"use client";

import { useState, type ReactNode } from "react";
import { Inline } from "../inline";

type Option = { label: string; rows: { name: string; value: string; tone?: "good" | "bad" }[]; says: string };
const EDGE = { good: "border-accent", bad: "border-danger", none: "border-border" };

/** Buttons to choose from. The chosen one shows its values and what they mean. Starts with the first one. */
export function Pick({ id, options, cols = "grid-cols-2", children }: { id: string; options: Option[]; cols?: string; /** A picture for option n. */ children?: (n: number) => ReactNode }) {
  const [at, setAt] = useState(0);
  return (
    <div className="flex flex-col gap-3">
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o, i) => (
          <button key={o.label} type="button" aria-pressed={at === i} className={`btn-secondary min-h-12 border-2 px-2 ${at === i ? "border-accent bg-accent-soft" : "border-border"}`} onClick={() => setAt(i)} data-testid={`${id}-${i}`}>
            <Inline>{o.label}</Inline>
          </button>
        ))}
      </div>
      {children?.(at)}
      <dl className="flex flex-col gap-1.5" data-testid={`${id}-values`}>
        {options[at].rows.map((r) => (
          <div key={r.name} className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border-2 bg-surface-2 px-3 ${EDGE[r.tone ?? "none"]}`}>
            <dt className="font-semibold">{r.name}</dt>
            <dd className="text-right font-mono">{r.value}</dd>
          </div>
        ))}
      </dl>
      <p role="status" className="min-h-20" data-testid={`${id}-says`}>
        <Inline>{options[at].says}</Inline>
      </p>
    </div>
  );
}
