"use client";

import { useState } from "react";
import { BUFFERS, other, ownersOf, START, step, takenBefore, type Pool, type Thread } from "@/lib/play/race-model";
import { Inline } from "../inline";

const LINES = [
  { name: "check", code: "if (!used[i])", done: "found" },
  { name: "mark", code: "used[i] = 1;", done: "took" },
];

/** You choose which thread runs its next line, and look for an order where both take buffer 2. */
export function Schedule() {
  const [pool, setPool] = useState(START);
  const [last, setLast] = useState<Thread | null>(null);

  const tap = (who: Thread) => {
    setPool(step(pool, who));
    setLast(who);
  };

  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="The four buffers" className="grid grid-cols-4 gap-2 text-center text-sm" data-testid="buffers">
        {BUFFERS.map((b) => {
          const owners = ownersOf(pool, b);
          const edge = owners.length > 1 ? "border-danger" : owners.length ? "border-accent" : "border-border";
          return (
            <li key={b} className={`rounded-xl border-2 py-1.5 ${edge} ${takenBefore(b) ? "bg-surface-2" : "bg-surface"}`}>
              <span className="block font-mono text-base font-semibold">{b}</span>{" "}
              <span className={owners.length > 1 ? "font-semibold text-danger" : owners.length ? "font-semibold text-accent" : "text-muted"}>
                {takenBefore(b) ? "in use" : owners.join(" and ") || "free"}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-2 gap-2">
        {(["A", "B"] as const).map((who) => (
          <Column key={who} who={who} {...pool[who]} onStep={() => tap(who)} />
        ))}
      </div>

      <p role="status" className="min-h-24" data-testid="schedule-result">
        <Inline>{said(pool, last)}</Inline>
      </p>
      <button
        type="button"
        className="btn-secondary self-start"
        disabled={!last}
        onClick={() => {
          setPool(START);
          setLast(null);
        }}
      >
        Start again
      </button>
    </div>
  );
}

function Column({ who, line, buffer, onStep }: Pool[Thread] & { who: Thread; onStep: () => void }) {
  return (
    <div role="group" aria-label={`Thread ${who}`} className="rounded-xl bg-surface-2 p-2">
      <p className="font-semibold">Thread {who}</p>
      <ol className="my-1 flex flex-col gap-1">
        {LINES.map(({ name, code, done }, i) => (
          <li key={name} className={`border-l-4 px-1.5 ${line === i ? "border-accent bg-accent-soft" : "border-transparent"}`}>
            <span className="flex justify-between text-sm">
              <span>{name}</span>{" "}
              <span className="font-semibold text-accent">{line > i ? `✓ ${done} ${buffer}` : line === i && "next"}</span>
            </span>
            <code className="block font-mono text-[13px]">{code}</code>
          </li>
        ))}
      </ol>
      <button type="button" className="btn-secondary w-full" disabled={line === 2} onClick={onStep}>
        {who}: next line
      </button>
    </div>
  );
}

function said(pool: Pool, last: Thread | null) {
  if (!last) return "Nobody has looked yet. Tap a thread to run its first line.";
  const them = other(last);
  const { line, buffer } = pool[last];
  const { line: theirs, buffer: found } = pool[them];
  if (line === 2 && theirs === 2)
    return buffer === found
      ? "**Both threads got buffer 2.** One image will show the other's pixels. Both checked before either had marked. That gap between check and mark is **the window**."
      : `No bug this time: ${them} got buffer ${found} and ${last} got buffer ${buffer}. ${them} had already marked its buffer when ${last} checked. Start again and try another order.`;
  if (line === 2)
    return theirs
      ? `${last} marked buffer ${buffer}. But ${them} has **already checked** it, and won't look again.`
      : `${last} marked buffer ${buffer}. When ${them} checks now, it will see that it's in use.`;
  if (theirs === 2) return `Buffer ${found} is in use, so ${last} found buffer ${buffer}. They can't clash any more. Let ${last} mark it.`;
  if (theirs === 1) return `${last} found buffer ${buffer} free too, because ${them} hasn't marked it yet. The bug is now certain. Let both of them mark.`;
  return `${last} found buffer ${buffer} free, but hasn't marked it yet. Who goes next?`;
}
