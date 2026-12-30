"use client";

import { useState, type ReactNode } from "react";
import { hex } from "@/lib/play/address";
import { A, add, holder, shared, start } from "@/lib/play/sharing-model";
import { Inline } from "../inline";

const NEAR = 0x1008;
const FAR = 0x1040;
const h = (n: number) => `0x${hex(n, 4)}`;

/** Add on either core, count how often the line moves, then give b a line of its own. */
export function MoveTheCounter() {
  const [s, set] = useState(() => start(NEAR));
  const [said, setSaid] = useState("Nobody has the line yet.");
  const together = shared(s);

  const tap = (core: 0 | 1) => {
    const to = add(s, core);
    const name = core ? "b" : "a";
    set(to);
    if (to.moves > s.moves) setSaid(`Core ${1 - core} had the line. It **moves** to core ${core}, and only then \`${name}\` goes up.`);
    else if (holder(s, core) === core) setSaid(`Core ${core} still has the line with \`${name}\`. **No waiting.**`);
    else setSaid(`Core ${core} gets the line with \`${name}\` from memory, and adds 1.`);
  };
  const place = (b: number) => {
    set(start(b));
    setSaid(b === FAR ? "`b` starts a new line now. Add again, in turn." : "`b` is right after `a` again, in the same line.");
  };

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2" aria-label="Cache lines" data-testid="lines">
        <Row at={A} who={holder(s, 0)}>
          <Counter name="a" value={s.counts[0]} />
          {together && <Counter name="b" value={s.counts[1]} />}
        </Row>
        <Row at={A + 0x40} who={together ? undefined : holder(s, 1)}>
          {!together && <Counter name="b" value={s.counts[1]} />}
        </Row>
      </ul>
      <p className="font-semibold" data-testid="moves">
        Lines moved: {s.moves}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {([0, 1] as const).map((core) => (
          <button key={core} type="button" className="btn-secondary min-h-14 border-2 border-accent" onClick={() => tap(core)} data-testid={`add-${core}`}>
            Core {core} adds to {core ? "b" : "a"}
          </button>
        ))}
        <button type="button" className="btn-secondary col-span-2 min-h-12" onClick={() => place(together ? FAR : NEAR)} data-testid="move-b">
          Move b to {h(together ? FAR : NEAR)}
        </button>
      </div>
      <p role="status" className="min-h-18" data-testid="place-result">
        <Inline>{said}</Inline>
      </p>
    </div>
  );
}

function Row({ at, who, children }: { at: number; who?: 0 | 1; children: ReactNode }) {
  return (
    <li className="rounded-xl border-2 border-border bg-surface-2 px-3 py-2">
      <span className="flex justify-between text-sm text-muted">
        <span>
          Line <span className="font-mono">{h(at)}</span>
        </span>{" "}
        <span className={who === undefined ? "" : "font-semibold text-accent"}>{who === undefined ? "in memory" : `core ${who} has it`}</span>
      </span>{" "}
      <span className="mt-1 flex min-h-9 gap-2">{children}</span>
    </li>
  );
}

function Counter({ name, value }: { name: string; value: number }) {
  return (
    <span className="rounded-lg border-2 border-accent bg-surface px-3 py-1 font-mono font-semibold">
      {name} = {value}
    </span>
  );
}
