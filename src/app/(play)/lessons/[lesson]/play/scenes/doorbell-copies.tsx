"use client";

import { useState } from "react";
import { hex } from "@/lib/play/address";
import { act, START, type Line, type Op, type State } from "@/lib/play/doorbell-model";
import { Inline } from "../inline";

const CORES = [0, 1] as const;
const OPS: Op[] = ["reads", "writes"];

const STATES: Record<State, { words: string; name: string }> = {
  M: { words: "Only copy, changed", name: "Modified (M)" },
  E: { words: "Only copy, same as memory", name: "Exclusive (E)" },
  S: { words: "Others may have it too", name: "Shared (S)" },
  I: { words: "No copy", name: "Invalid (I)" },
};
const FIRST = "Start with this: Core 0 reads, Core 1 reads, Core 0 writes, Core 1 reads.";

/** Two cores and the one cache line that holds our job. Reads and writes always leave them in agreement. */
export function CacheCopies() {
  const [line, setLine] = useState(START);
  const [said, setSaid] = useState(FIRST);
  const [tried, setTried] = useState(false); // one core has read what the other wrote

  const tap = (core: 0 | 1, op: Op) => {
    const after = act(line, core, op);
    setLine(after);
    setSaid(say(line, after, core, op));
    if (op === "reads" && line.states[core] === "I" && line.states[1 - core] === "M") setTried(true);
  };
  const reset = () => {
    setLine(START);
    setSaid(FIRST);
    setTried(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {CORES.map((core) => {
          const state = line.states[core];
          return (
            <div key={core} className="flex flex-col gap-2">
              <div
                className={`rounded-xl border-2 bg-surface-2 p-2 text-sm ${state === "I" ? "border-dashed border-muted" : "border-accent"}`}
                data-testid={`core-${core}`}
              >
                <p className="text-muted">Core {core}</p>
                <p className="min-h-10 font-semibold">{STATES[state].words}</p>
                <p className="min-h-5 font-mono">{state !== "I" && `len = ${show(line)}`}</p>
                <p className="text-muted">{STATES[state].name}</p>
              </div>
              {OPS.map((op) => (
                <button key={op} type="button" className="btn-secondary w-full" onClick={() => tap(core, op)}>
                  Core {core} {op}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <p role="status" className="min-h-18" data-testid="copies-result">
        <Inline>{said}</Inline>
      </p>

      {tried && (
        <p className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="copies-end">
          <strong>You can&apos;t catch an old value.</strong> Caches agree about one address. They promise nothing about the order of two, like our
          len and the doorbell. (The four states are called MESI. Real chips add small variations.)
        </p>
      )}
      <button type="button" className="btn-secondary self-start" onClick={reset}>
        Start again
      </button>
    </div>
  );
}

const show = (line: Line) => `0x${hex(line.len, 4)}`;

function say(before: Line, after: Line, core: 0 | 1, op: Op) {
  const [me, them] = [`Core ${core}`, `Core ${1 - core}`];
  const [mine, theirs] = [before.states[core], before.states[1 - core]];
  const len = `\`${show(after)}\``;
  if (op === "writes") {
    if (theirs !== "I") return `${them} must drop its copy first. Then ${me} writes ${len}. No old copy is left.`;
    if (mine === "I") return `${me} fetches the line and writes ${len}. Only this copy has the new value.`;
    return `${me} has the only copy, so it writes ${len} without asking anyone.`;
  }
  if (mine !== "I") return `${me} already has a copy. It reads ${len} from there.`;
  if (theirs === "M") return `${them} had the only new copy and must share it. ${me} reads ${len}, not an old value.`;
  if (theirs === "I") return `Nobody had a copy. ${me} gets ${len} from memory.`;
  return `Now both cores have a copy, and both hold ${len}.`;
}
