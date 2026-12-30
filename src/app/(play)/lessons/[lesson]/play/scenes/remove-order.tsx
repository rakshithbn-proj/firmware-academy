"use client";

import { useState } from "react";
import { EARLY, interrupt, LAST, left, type Thing } from "@/lib/play/remove-model";
import { Inline } from "../inline";

const SAYS = {
  handled: "Everything is still there. An interrupt comes, and the handler does its work.",
  frozen: "An interrupt comes. The handler **still runs** and reads from the fan. But the clock is off. **The board freezes.**",
  quiet: "An interrupt comes, but the handler is gone. **Nothing happens**, and the rest can go safely.",
};

/** Give back what probe took, step by step, with the interrupt taken last or before the clock. */
export function RemoveTheDriver() {
  const [order, setOrder] = useState<Thing[]>(EARLY);
  const [given, setGiven] = useState(0);
  const still = left(order, given);
  const now = interrupt(still);
  const over = now === "frozen" || given === order.length;

  const choose = (to: Thing[]) => {
    setOrder(to);
    setGiven(0);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {[EARLY, LAST].map((o) => (
          <button key={o[1]} type="button" aria-pressed={order === o} className={`btn-secondary min-h-12 border-2 text-sm ${order === o ? "border-accent bg-accent-soft" : "border-border"}`} onClick={() => choose(o)} data-testid={`order-${o[1]}`}>
            {o === LAST ? "Interrupt taken last" : "Interrupt before clock"}
          </button>
        ))}
      </div>
      <ol className="flex flex-col-reverse gap-1.5" aria-label="What probe took, the last one on top">
        {order.map((t, i) => {
          const here = i < still.length;
          return (
            <li key={t} className={`flex min-h-10 items-center justify-between rounded-xl border-2 px-3 font-semibold ${here ? "border-accent bg-accent-soft" : "border-dashed border-border text-muted"}`}>
              <span>
                {i + 1}. {t}
              </span>
              <span className="text-sm font-normal">{here ? "" : "given back"}</span>
            </li>
          );
        })}
      </ol>
      <button type="button" className="btn-secondary min-h-12 border-2 border-accent" onClick={() => (over ? choose(order) : setGiven(given + 1))} data-testid="give-back">
        {over ? "Start again" : `Give back: ${still[still.length - 1]}`}
      </button>
      <p role="status" className={`min-h-20 ${now === "frozen" ? "text-danger" : ""}`} data-testid="remove-result">
        <Inline>{given === order.length ? "All three are given back, and nothing went wrong. The driver has left." : SAYS[now]}</Inline>
      </p>
    </div>
  );
}
