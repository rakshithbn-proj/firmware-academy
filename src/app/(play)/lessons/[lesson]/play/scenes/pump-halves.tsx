"use client";

import { useState } from "react";
import { CHANGES, found, middle, SEARCH, test } from "@/lib/play/pump-model";
import { Inline } from "../inline";

const at = (change: number) => `${(change / CHANGES) * 100}%`;

/** Test the middle change again and again, until one is left. */
export function HalveTheChanges() {
  const [s, setS] = useState(SEARCH);
  const [said, setSaid] = useState("The first bad change is somewhere in **1 to 128**.");
  const done = found(s);

  const onTest = () => {
    const m = middle(s);
    const to = test(s);
    const passed = to.good === m;
    setS(to);
    setSaid(
      found(to)
        ? `Change ${to.good} is good and change ${to.bad} is bad. So it's **change ${to.bad}**, after **${to.tests} tests**, not 128. Its title: "save more power before sleeping". That added the 0.2 ms.`
        : passed
          ? `Change ${m} **passes**, so the bug came later. Throw ${s.good + 1} to ${m} away.`
          : `Change ${m} **resets**, so the bug was already in. Throw everything after ${m} away.`,
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="flex justify-between gap-2 font-semibold">
        <span data-testid="halves-left">{done ? `Change ${s.bad}` : `Left: ${s.good + 1} to ${s.bad}`}</span>
        <span>Tests: {s.tests}</span>
      </p>
      <div className="relative h-12 overflow-hidden rounded-xl bg-surface-2" aria-hidden>
        <span className="absolute inset-y-0 bg-accent" style={{ left: at(s.good), width: `max(4px, ${at(s.bad - s.good)})` }} />
        {!done && <span className="absolute inset-y-0 border-l-4 border-text" style={{ left: at(middle(s)) }} />}
      </div>
      <button type="button" className="btn-secondary min-h-14 border-2 border-accent text-base" onClick={done ? () => (setS(SEARCH), setSaid("The first bad change is somewhere in **1 to 128**.")) : onTest} data-testid="halves-test">
        {done ? "Start again" : `Test change ${middle(s)}`}
      </button>
      <p role="status" className="min-h-28" data-testid="halves-result">
        <Inline>{said}</Inline>
      </p>
    </div>
  );
}
