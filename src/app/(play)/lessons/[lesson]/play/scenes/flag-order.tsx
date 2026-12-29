"use client";

import { useState } from "react";
import { Inline } from "../inline";

const OLD = "0x0200";
const NEW = "0x1000";
const WRITES = [
  { name: "len", code: `len = ${NEW}` },
  { name: "ready", code: "ready = 1" },
] as const;
type Write = (typeof WRITES)[number]["name"];

/** `visible` keeps the order they arrived in; `got` is the size B used, once it has used one. */
type Round = { visible: Write[]; got?: string; verdict?: string; say: string };

const START: Round = { visible: [], say: "Both writes wait inside core 0. Which one gets out first?" };
const PAIRED: Round = { visible: [], say: "The pair is on. Start over, and try to give B the old size again." };
const DONE = "B has already read our message. Tap “Start again” to try another order.";

/** You are the memory: choose which write becomes visible first, and when B looks. Release then forbids the bad order. */
export function FlagOrder() {
  const [paired, setPaired] = useState(false);
  const [round, setRound] = useState(START);
  const { visible, got, verdict, say } = round;
  const len = visible.includes("len") ? NEW : OLD;
  const ready = visible.includes("ready");
  const held = paired && len === OLD;

  return (
    <div className="flex flex-col gap-3" data-testid="flag-order">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="A's two writes">
        {WRITES.map((w) => {
          const out = visible.includes(w.name);
          return (
            <button
              key={w.name}
              type="button"
              aria-pressed={out}
              data-testid={`write-${w.name}`}
              className={`min-h-14 rounded-xl border-2 px-2 py-1.5 ${out ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
              onClick={() => setRound(arrive(round, w.name, held))}
            >
              <span className="block font-mono text-sm font-semibold">{w.code}</span>
              <span className="block text-sm text-muted">{out ? "visible" : w.name === "ready" && held ? "must wait for len" : "waiting"}</span>
            </button>
          );
        })}
      </div>

      <div>
        <p className="mb-1 text-sm text-muted">What core 1 can read now, and what B used</p>
        <dl className="grid grid-cols-3 gap-2 text-center" data-testid="flag-seen">
          <Cell name="len" value={len} note={len === OLD ? "old size" : "new size"} />
          <Cell name="ready" value={ready ? "1" : "0"} note={ready ? "go" : "wait"} />
          <Cell name="B used" value={got ?? "nothing"} note={!got ? "yet" : got === OLD ? "wrong size" : "right size"} bad={got === OLD} />
        </dl>
      </div>

      <button type="button" className="btn-secondary w-full border-2 border-accent text-base" data-testid="b-looks" onClick={() => setRound(look(round, paired))}>
        B looks
      </button>

      <div role="status" className="min-h-24" data-testid="flag-result">
        {verdict && <p className={`font-semibold ${got === OLD ? "text-danger" : "text-accent"}`}>{verdict}</p>}
        <p>
          <Inline>{say}</Inline>
        </p>
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <button
          type="button"
          aria-pressed={paired}
          data-testid="pair"
          className={`min-h-11 rounded-xl border-2 px-3 text-sm font-semibold ${paired ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
          onClick={() => {
            setPaired(!paired);
            setRound(paired ? START : PAIRED);
          }}
        >
          {paired && <span aria-hidden>✓ </span>}
          Release and acquire
        </button>
        <button type="button" className="btn-secondary px-3" onClick={() => setRound(START)}>
          Start again
        </button>
      </div>
    </div>
  );
}

/** `held`: release is on and `len` isn't visible yet. */
function arrive(round: Round, write: Write, held: boolean): Round {
  const { visible, got } = round;
  if (visible.includes(write)) return got ? { ...round, verdict: undefined, say: DONE } : round;
  if (write === "ready" && held)
    return { visible, say: "Not yet. A stored `ready` with **release**, so it can't become visible before `len`. Let `len` out first." };
  const now = [...visible, write];
  if (got) return { visible: now, got, say: `The new \`len\` is visible now. Too late: B already used \`${OLD}\`.` };
  if (now.length === 2) return { visible: now, say: "Both writes are visible now. B hasn't looked yet." };
  return {
    visible: now,
    say: write === "len" ? "The new `len` is visible. `ready` is still waiting." : "`ready` is visible, but the new `len` is still waiting.",
  };
}

/** B checks `ready`, and reads `len` only if it's 1. */
function look(round: Round, paired: boolean): Round {
  const { visible, got } = round;
  if (got) return { ...round, verdict: undefined, say: DONE };
  if (!visible.includes("ready"))
    return { visible, verdict: "Too early, no harm", say: "B sees that `ready` is 0. It doesn't touch `len`, and will look again later." };
  if (!visible.includes("len"))
    return { visible, got: OLD, verdict: "That's the bug", say: `B sees that \`ready\` is 1 and reads \`${OLD}\`, the size of the last image. It shows only part of ours.` };
  const why = paired
    ? "With the pair on, no order gives B the old one."
    : visible[0] === "ready"
      ? "This time. A moment earlier, it would have got the old one."
      : "`len` was visible before `ready`, as A wrote them.";
  return { visible, got: NEW, verdict: "Right size", say: `B sees that \`ready\` is 1 and reads \`${NEW}\`. ${why}` };
}

function Cell({ name, value, note, bad }: { name: string; value: string; note: string; bad?: boolean }) {
  return (
    <div className={`rounded-xl border-2 bg-surface-2 px-1 py-1.5 ${bad ? "border-danger" : "border-transparent"}`}>
      <dt className="text-sm text-muted">{name}</dt>
      <dd>
        <span className="block font-mono font-semibold">{value}</span>
        <span className={`block text-sm ${bad ? "font-semibold text-danger" : ""}`}>{note}</span>
      </dd>
    </div>
  );
}
