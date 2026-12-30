"use client";

import { useState } from "react";
import { FIRST, map, send, unmap, write, type Packet } from "@/lib/play/packet-model";
import { Inline } from "../inline";

/** Write, map, send and unmap in any order, and see which packet goes out. */
export function WhoseBuffer() {
  const [p, setP] = useState(FIRST);
  const [said, setSaid] = useState("Packet 1 went out long ago. Write the next one.");
  const tap = (to: Packet, text: string) => {
    setP(to);
    setSaid(text);
  };

  const onWrite = () => {
    const to = write(p);
    tap(to, p.mapped ? `You wrote packet ${to.cache}, but the buffer is **the card's** now. The new bytes stay in the cache.` : `Packet ${to.cache} is in the cache. Memory still has packet ${to.memory}.`);
  };
  const onMap = () => {
    const to = p.mapped ? unmap(p) : map(p);
    tap(to, to.mapped ? `The kernel wrote the cache to memory. Memory has **packet ${to.memory}**, and the buffer is the card's.` : "The buffer is the CPU's again. You may write.");
  };
  const onSend = () => {
    const to = send(p);
    tap(to, to.sent === p.cache ? `The card read memory and sent **packet ${to.sent}**. Right.` : `The card read memory and sent **packet ${to.sent}**. That's old: packet ${p.cache} is still in the cache.`);
  };

  const old = p.sent !== null && p.sent !== p.cache;
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-1.5">
        <Row name="CPU's cache" value={`packet ${p.cache}`} />
        <Row name="Memory" value={`packet ${p.memory}`} edge={p.cache === p.memory ? "border-border" : "border-danger"} />
        <Row name="Card sent" value={p.sent === null ? "-" : `packet ${p.sent}`} edge={p.sent === null ? "border-border" : old ? "border-danger" : "border-accent"} />
      </dl>
      <p className="font-semibold" data-testid="packet-owner">
        The buffer is {p.mapped ? "the card's" : "the CPU's"}
      </p>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={onWrite} data-testid="packet-write">
          Write
        </button>
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={onMap} data-testid="packet-map">
          {p.mapped ? "Unmap" : "Map"}
        </button>
        <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={onSend} disabled={!p.mapped} data-testid="packet-send">
          Send
        </button>
      </div>
      <p role="status" className="min-h-20" data-testid="packet-result">
        <Inline>{said}</Inline>
      </p>
    </div>
  );
}

function Row({ name, value, edge = "border-border" }: { name: string; value: string; edge?: string }) {
  return (
    <div className={`flex min-h-11 items-center justify-between rounded-xl border-2 bg-surface-2 px-3 ${edge}`}>
      <dt className="font-semibold">{name}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}
