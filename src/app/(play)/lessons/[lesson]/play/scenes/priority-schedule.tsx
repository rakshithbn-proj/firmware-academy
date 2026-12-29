"use client";

import { useState } from "react";
import { mostUrgent, run, START, stateOf, TASKS, waited, type Moment, type Task } from "@/lib/play/priority-model";
import { Inline } from "../inline";

const END = 16; // the tracks show 0 to 16 ms
const LIMIT = 11; // Guard asks at 1 ms and may wait 10
const at = (ms: number) => `${(ms / END) * 100}%`;

const PRIORITY: Record<Task, string> = { Guard: "high", Copy: "medium", Log: "low" };
const STATE = { asleep: "Asleep", ready: "Ready", waiting: "Waits for the lock", done: "Finished" };

/** The first turn is shown, so the rule has been seen once before the first tap. */
const SHOWN = run(START, "Log");
/** What to say at the start and after each right tap. */
const SAID = [
  "At 0 ms only Log was awake, so Log ran. It took the lock. Now it's 1 ms, and **Guard wakes up**. Tap the task that runs now.",
  "Guard asks for the lock, but Log has it. So Guard **waits**. Who runs now?",
  "Log runs for 1 ms more. Then **Copy wakes up**. Who runs now?",
  "Copy runs for all of its 12 ms. Log still has the lock, and Guard still waits. Who runs now?",
];

/** Tap the task that runs, one moment after another. Following the rule exactly still makes Guard late. */
export function BeTheScheduler() {
  const [taps, setTaps] = useState(0);
  const [m, setM] = useState(SHOWN);
  const [wrong, setWrong] = useState<Task | null>(null);
  const over = m.got !== undefined;

  const tap = (task: Task) => {
    if (over) return;
    if (task !== mostUrgent(m)) {
      setWrong(task);
      return;
    }
    setWrong(null);
    setTaps(taps + 1);
    setM(run(m, task));
  };
  const restart = () => {
    setTaps(0);
    setM(SHOWN);
    setWrong(null);
  };

  return (
    <div className="flex flex-col gap-3" data-testid="schedule">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <p>
          <strong>{m.now} ms</strong>
          <span className="text-muted"> · Lock: {over ? "Guard has it" : "Log has it"}</span>
        </p>
        <button type="button" className="btn-ghost" onClick={restart} data-testid="schedule-again">
          Start over
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {TASKS.map((task) => {
          const state = stateOf(m, task);
          return (
            <button
              key={task}
              type="button"
              aria-disabled={over}
              onClick={() => tap(task)}
              data-testid={`task-${task}`}
              className={`rounded-xl border-2 bg-surface px-3 py-2 text-left ${wrong === task ? "border-danger" : "border-border"}`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span>
                  <span className="font-semibold">{task}</span> <span className="text-sm text-muted">{PRIORITY[task]}</span>
                </span>{" "}
                <span className={`text-sm ${state === "ready" ? "font-semibold text-accent" : "text-muted"}`}>
                  {over && task === "Guard" ? "Has the lock" : STATE[state]}
                </span>
              </span>
              <Track m={m} task={task} />
            </button>
          );
        })}
        <div aria-hidden className="mx-3.5 flex text-xs text-muted">
          {[0, 5, 10].map((ms) => (
            <span key={ms} className="shrink-0" style={{ width: at(5) }}>
              {ms}
            </span>
          ))}
          <span className="whitespace-nowrap">15 ms</span>
        </div>
      </div>

      <p role="status" className="min-h-24" data-testid="schedule-result">
        {wrong && <span className="font-semibold text-danger">Not {wrong}. </span>}
        <Inline>{wrong ? whyNot(m, wrong) : over ? late(m) : SAID[taps]}</Inline>
      </p>
    </div>
  );
}

function whyNot(m: Moment, task: Task) {
  switch (stateOf(m, task)) {
    case "asleep":
      return "It's asleep: it has nothing to do yet.";
    case "waiting":
      return "It's the most urgent, but it's waiting for the lock. A waiting task isn't **ready**, so it can't run.";
    case "done":
      return "It has finished its work.";
    case "ready":
      return `It's ready, but so is ${mostUrgent(m)}, and ${mostUrgent(m)} is more urgent.`;
  }
}

const late = (m: Moment) =>
  `Log gives the lock back, and Guard gets it **${waited(m)} ms** after asking. Its limit was 10, so it's **too late**. You followed the rule every time.`;

/** Solid where the task ran, dashed where Guard waited. A cover over the future slides away as time passes. */
function Track({ m, task }: { m: Moment; task: Task }) {
  const guard = task === "Guard" && m.asked !== undefined;
  return (
    <span aria-hidden className="relative mt-1 block h-4 overflow-hidden rounded bg-surface-2">
      {m.ran.map(
        (r) => r.task === task && <span key={r.from} className="absolute inset-y-0 bg-accent" style={{ left: at(r.from), width: at(r.to - r.from) }} />,
      )}
      {guard && (
        <span className="absolute inset-y-0 border-2 border-dashed border-danger" style={{ left: at(m.asked!), width: at(m.now - m.asked!) }} />
      )}
      <span
        className="absolute inset-0 origin-right bg-surface-2 transition-transform duration-500 motion-reduce:transition-none"
        style={{ transform: `scaleX(${1 - m.now / END})` }}
      />
      {guard && (
        <span className="absolute inset-y-0 border-l-2 border-text pl-1 text-xs leading-4 text-text" style={{ left: at(LIMIT) }}>
          limit
        </span>
      )}
    </span>
  );
}
