"use client";

import { useState } from "react";
import { useBeats, type SceneProps } from "../beats";
import { Inline } from "../inline";

const BUILDS = [
  { name: "Firmware", how: "plain `-O2`: make it fast" },
  { name: "Linux kernel", how: "`-O2` plus safety flags" },
];
const ANSWERS = ["Keep", "Delete"] as const;
type Answer = (typeof ANSWERS)[number];

/** `line` (from 1) is the check in question. `why` is per build: plain -O2 deletes all three checks, the kernel's flags keep them. */
const ROUNDS = [
  {
    ask: "The driver crashed, even with its NULL check. Be the **compiler** and see what happens to that check. Our code has two builds. Keep or delete it in each?",
    code: "int ring = job->ring;\nif (!job)\n    return -EINVAL;",
    line: 2,
    why: [
      "The line above read through `job`, so `job` can't be NULL.",
      "`-fno-delete-null-pointer-checks` tells you not to assume that.",
    ],
  },
  {
    ask: "Same job, next check. An `int` can't go above `0x7FFFFFFF`. This asks if our job's `size` is already there, with no room to add 1.",
    code: "if (job->size + 1 < job->size)\n    return -EINVAL;",
    line: 1,
    why: [
      "In C, an `int` must never go past its top value. So `size + 1` can't be smaller.",
      "`-fno-strict-overflow` says it wraps round to a negative number. The check works.",
    ],
  },
  {
    ask: "Same job, last check. `scale` is a `float *`, a pointer to a number with a fraction. By mistake, it points at our job's `size`.",
    code: "int size = job->size;\n*scale = 0.5f;\nif (job->size != size)\n    return -EINVAL;",
    line: 3,
    why: [
      "In C, a write through a `float *` must never land on an `int`. So `size` can't have changed.",
      "`-fno-strict-aliasing` says it might. You read `size` again and compare.",
    ],
  },
];

/** Three checks on the same job: keep or delete each one, for two builds, then see what GCC does. */
export function BeTheCompiler({ beats }: SceneProps) {
  const [round, setRound] = useState(0);
  const [picks, setPicks] = useState<Record<string, Answer>>({});
  useBeats(beats, round, ROUNDS.length, setRound);
  const { ask, code, line, why } = ROUNDS[round];
  const pickOf = (build: number) => picks[`${round}-${build}`];
  const answered = BUILDS.every((_, b) => pickOf(b));

  return (
    <div className="flex flex-col gap-3" data-testid="compiler">
      <div>
        <p className="mb-1 text-sm text-muted">
          Round {round + 1} of {ROUNDS.length}
        </p>
        <p>
          <Inline>{ask}</Inline>
        </p>
      </div>
      <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm">
        <strong>Your one rule:</strong> assume the programmer never breaks the rules of C.
      </p>

      <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-surface-2 py-2 font-mono text-[13px] leading-6">
        {code.split("\n").map((text, i) => (
          <code key={i} className={`block min-w-max border-l-4 px-3 ${line === i + 1 ? "border-accent bg-accent-soft" : "border-transparent"}`}>
            {text}
          </code>
        ))}
      </pre>

      {BUILDS.map((build, b) => (
        <div key={build.name} role="group" aria-label={`${build.name} build`} className="flex items-center justify-between gap-2">
          <p className="text-sm">
            <span className="block text-base font-semibold">{build.name}</span>
            <Inline>{build.how}</Inline>
          </p>
          <div className="flex shrink-0 gap-2">
            {ANSWERS.map((a) => {
              const mine = pickOf(b) === a;
              return (
                <button
                  key={a}
                  type="button"
                  aria-pressed={mine}
                  className={`min-h-11 w-20 rounded-xl border-2 text-sm font-semibold ${mine ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
                  onClick={() => setPicks({ ...picks, [`${round}-${b}`]: a })}
                >
                  {mine && <span aria-hidden>✓ </span>}
                  {a}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div role="status" className="min-h-40">
        {answered && (
          <div className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3 text-sm" data-testid="compiler-result">
            {BUILDS.map((build, b) => {
              const real: Answer = b === 0 ? "Delete" : "Keep";
              const right = pickOf(b) === real;
              return (
                <p key={build.name}>
                  <span className={`font-semibold ${right ? "text-accent" : "text-danger"}`}>
                    {right ? "Right" : "Wrong"}: {b === 0 ? "deleted in the firmware" : "kept in the kernel"}.
                  </span>{" "}
                  <Inline>{why[b]}</Inline>
                </p>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
