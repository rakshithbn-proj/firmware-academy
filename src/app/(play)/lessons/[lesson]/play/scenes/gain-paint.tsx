"use client";

import { useState } from "react";
import { call, DEEPEST, EMPTY, overflowed, painted, PER_CALL, returnAll, WORDS, type Stack } from "@/lib/play/gain-model";
import { Inline } from "../inline";

const PAINT = "C5C5C5C5";
const ROWS = Array.from({ length: WORDS / PER_CALL }, (_, i) => i + 1);

/** Open calls one by one, let them return, and read the paint that's left. */
export function PaintTheStack() {
  const [s, setS] = useState(EMPTY);
  const over = overflowed(s);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col overflow-hidden rounded-xl border-2 border-border font-mono text-sm" data-testid="stack">
        {ROWS.map((n) => (
          <p key={n} className={`flex min-h-9 items-center justify-between border-b border-border px-3 ${n <= s.depth ? "bg-accent-soft" : "bg-surface-2"}`}>
            <span className="font-sans">{n <= s.depth ? `function ${n}` : n <= s.deepest ? "was used" : ""}</span>
            <span className={n <= s.deepest ? "text-muted" : "text-accent"}>{n <= s.deepest ? "00000007 2000A3F0" : `${PAINT} ${PAINT}`}</span>
          </p>
        ))}
        <p className={`flex min-h-9 items-center justify-between px-3 font-semibold ${over ? "bg-danger text-bg" : "bg-surface"}`} data-testid="paint-gain">
          <span className="font-sans">gain</span>
          <span>{over ? "00000007" : "00000004"}</span>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={() => setS(call(s))} disabled={s.depth === DEEPEST} data-testid="paint-call">
          Call one deeper
        </button>
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={() => setS(returnAll(s))} disabled={s.depth === 0} data-testid="paint-return">
          All return
        </button>
      </div>
      <p role="status" className="min-h-24" data-testid="paint-result">
        <Inline>{result(s)}</Inline>
      </p>
    </div>
  );
}

function result(s: Stack) {
  const left = painted(s);
  if (s.deepest === 0) return `All ${WORDS} words are painted, and no function has run yet.`;
  if (overflowed(s)) return "The fifth call didn't fit. It wrote over `gain`. And you'd have **no warning**: the paint only says that nothing was left.";
  if (s.depth > 0) return `${s.depth === 1 ? "One function is" : `${s.depth} functions are`} open. **${left} words** of paint are left.${left === 0 ? " The stack is completely full." : ""}`;
  return `They've all returned, but the paint **didn't come back**. ${left} words were never touched. So you can still see how full the stack was at its worst.`;
}
