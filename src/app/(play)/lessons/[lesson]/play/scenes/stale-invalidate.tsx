"use client";

import { useState } from "react";
import { hex } from "@/lib/play/address";
import { arrive, invalidate, read, START, type Line } from "@/lib/play/stale-model";
import { Inline } from "../inline";

const h = (n: number) => `0x${hex(n, 4)}`;

/** Read, let a message arrive, read again: old. Invalidate, read: new. */
export function ThrowItAway() {
  const [line, setLine] = useState(START);
  const [said, setSaid] = useState("The cache has no copy yet.");

  const tap = (to: Line, text: string) => {
    setLine(to);
    setSaid(text);
  };
  const onRead = () => {
    const to = read(line);
    const got = `\`${h(to.cache!)}\``;
    tap(
      to,
      line.cache === null
        ? `There's no copy, so the CPU gets ${got} **from memory**. The cache keeps a copy.`
        : line.cache === line.memory
          ? `The cache has a copy, so the CPU gets ${got} from there. It's still right.`
          : `The cache has a copy, so the CPU gets ${got} from there. **That's old.** Memory says \`${h(line.memory)}\`.`,
    );
  };
  const onArrive = () => {
    const to = arrive(line);
    tap(to, `The DMA engine wrote \`len = ${h(to.memory)}\` into memory. ${line.cache === null ? "The cache has no copy." : "The cache still has the old copy."}`);
  };
  const onInvalidate = () =>
    tap(invalidate(line), line.cache === null ? "There's no copy to throw away." : "The copy is **thrown away**. Memory hasn't changed. The next read has to go there.");

  const old = line.cache !== null && line.cache !== line.memory;
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-2">
        <Place name="Cache" value={line.cache} edge={old ? "border-danger" : line.cache === null ? "border-dashed border-muted" : "border-accent"} />
        <Place name="Memory" value={line.memory} edge="border-border" />
      </dl>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={onRead} data-testid="stale-read">
          CPU reads
        </button>
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={onArrive} data-testid="stale-arrive">
          Message arrives
        </button>
        <button type="button" className="btn-secondary col-span-2 min-h-12 border-2 border-accent" onClick={onInvalidate} data-testid="stale-invalidate">
          Invalidate
        </button>
      </div>
      <p role="status" className="min-h-24" data-testid="stale-result">
        <Inline>{said}</Inline>
      </p>
    </div>
  );
}

function Place({ name, value, edge }: { name: string; value: number | null; edge: string }) {
  return (
    <div className={`flex min-h-14 items-center justify-between rounded-xl border-2 bg-surface-2 px-3 ${edge}`} data-testid={`place-${name}`}>
      <dt className="font-semibold">{name}</dt>
      <dd className="font-mono">{value === null ? <span className="font-sans text-muted">no copy</span> : `len = ${h(value)}`}</dd>
    </div>
  );
}
