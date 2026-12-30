"use client";

import { useState } from "react";
import { bytesOf, hex, joinBuggy } from "@/lib/play/address";
import { Inline } from "../inline";

const FOUND = "It breaks at `0x80000000`, when the top byte reaches `80`. In ones and zeros, `7F` is `0111 1111` and `80` is `1000 0000`: the front one is 1 now.";
const STEPS = 1023; // 4 MB per step, across 4 GB
const EDGE = 512; // 2 GB

/** Slide the image through 4 GB of GPU memory and see what the buggy driver makes of its address. */
export function AddressSlider() {
  const [at, setAt] = useState(256); // 0x40001000, where the film starts;
  const [crossings, setCrossings] = useState(0);
  const address = at * 0x400000 + 0x1000;
  const bytes = bytesOf(address);
  const driver = hex(joinBuggy(bytes), 16);
  const broken = at >= EDGE;

  const move = (to: number) => {
    if (to >= EDGE !== broken) setCrossings(crossings + 1);
    setAt(to);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="relative h-16 overflow-hidden rounded-xl border border-border bg-surface-2" aria-hidden>
          <div className="absolute inset-y-0 left-1/2 border-l-2 border-dashed border-muted" />
          <div
            className={`absolute inset-y-2 w-8 rounded-lg ${broken ? "bg-danger" : "bg-accent"}`}
            style={{ left: `calc(${at / STEPS} * (100% - 2rem))` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={STEPS}
          value={at}
          onChange={(e) => move(Number(e.target.value))}
          aria-label="Where the image is in GPU memory"
          aria-valuetext={`${(at / 256).toFixed(1)} GB. The driver's address is ${broken ? "wrong" : "right"}.`}
          className={`h-11 w-full ${broken ? "accent-danger" : "accent-accent"}`}
          data-testid="address-slider"
        />
        <div className="flex justify-between text-sm text-muted" aria-hidden>
          <span>0</span>
          <span className="text-center">
            <span className="font-mono">0x80000000</span>
            <br />2 GB
          </span>
          <span>4 GB</span>
        </div>
      </div>

      <div>
        <p className="mb-1 text-sm text-muted">Our image is really at</p>
        <p className="mb-4 font-mono text-lg font-semibold">0x{hex(address, 8)}</p>
        <p className="mb-2 text-sm text-muted">The firmware sends four bytes, lowest first</p>
        <div className="grid grid-cols-4 gap-2 text-center font-mono text-lg">
          {bytes.map((b, i) => (
            <span key={i} className={`rounded-lg border-2 py-2 ${i < 3 ? "border-border" : broken ? "border-danger" : "border-accent"}`}>
              {hex(b, 2)}
            </span>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1 text-sm text-muted">The driver builds this address</p>
        <p className={`font-mono text-lg font-semibold ${broken ? "text-danger" : "text-accent"}`} data-testid="driver-address">
          0x{driver}
        </p>
        <p className="text-sm">{broken ? "Wrong: nothing is there." : "Right: that's the image."}</p>
      </div>

      <p role="status" className="min-h-12 font-semibold">
        {crossings >= 2 && <Inline>{FOUND}</Inline>}
      </p>
    </div>
  );
}
