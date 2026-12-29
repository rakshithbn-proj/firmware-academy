"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Inline } from "../inline";

const MOMENTS = 6;
const IDLE_AT = 5; // the engine is done at the fifth moment

type Cell = "busy" | "idle" | "note";
const engineAt = (moment: number): Cell => (moment >= IDLE_AT ? "idle" : "busy");

/** Look at the engine yourself, one tap per moment. Then watch the compiled code look once and trust its note. */
export function TapToLook() {
  const [looks, setLooks] = useState(0);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(0); // moments the compiled code has run; 0 until you start it
  const caught = looks === IDLE_AT;
  const light = engineAt(code || looks);

  // The cover slides back after a look. The answer stays in the row below.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(false), 1200);
    return () => clearTimeout(t);
  }, [open, looks]);

  useEffect(() => {
    if (!code || code === MOMENTS) return;
    const t = setTimeout(() => setCode(code + 1), 700);
    return () => clearTimeout(t);
  }, [code]);

  const tap = () => {
    if (caught) {
      setCode(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? MOMENTS : 1);
      return;
    }
    setLooks(looks + 1);
    setOpen(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className={`grid gap-2 ${code ? "grid-cols-2" : ""}`} aria-hidden>
        <Tile title="Our engine's light" reading={code === 1}>
          <State value={light} />
          {!code && (
            <span
              className={`absolute inset-0 grid place-items-center rounded-lg border-2 border-dashed border-muted bg-surface text-muted transition-transform duration-200 motion-reduce:transition-none ${open ? "translate-y-[110%]" : ""}`}
            >
              Covered
            </span>
          )}
        </Tile>
        {code > 0 && (
          <Tile title="The code's note" reading={code > 1}>
            <State value="busy" />
          </Tile>
        )}
      </div>

      <button type="button" className="btn-secondary min-h-14 w-full border-2 border-accent text-base" onClick={tap} data-testid="look">
        {!caught ? "Look" : code ? "Watch it again" : "Watch the compiled code"}
      </button>

      <p role="status" className="min-h-18" data-testid="look-result">
        <Inline>{said(looks, code)}</Inline>
      </p>

      <Row label="You" cells={Array.from({ length: looks }, (_, i) => engineAt(i + 1))} />
      {code > 0 && <Row label="Compiled code" cells={Array.from({ length: code }, (_, i) => (i ? "note" : "busy"))} />}
    </div>
  );
}

function said(looks: number, code: number) {
  if (code === MOMENTS) return "It looked **once**, noted busy, and now reads only **its own note**. Our engine is idle, and the code will never find out.";
  if (code) return "Watch where the code looks.";
  if (looks === IDLE_AT) return `It's **idle**. You looked ${looks} times, because the light can change without you. Now watch the compiled code do the same job.`;
  return looks ? `Look ${looks}: still **busy**. Look again.` : "";
}

function Tile({ title, reading, children }: { title: string; reading: boolean; children: ReactNode }) {
  return (
    <div className={`rounded-xl border-2 bg-surface-2 p-2 text-center ${reading ? "border-accent" : "border-transparent"}`}>
      <p className="text-sm text-muted">{title}</p>
      <div className="relative my-1 grid h-16 place-items-center overflow-hidden">{children}</div>
      <p className="h-5 text-sm font-semibold text-accent">{reading && "Code looks here"}</p>
    </div>
  );
}

function State({ value }: { value: Cell }) {
  const busy = value === "busy";
  return (
    <span className="flex items-center gap-2 text-left">
      <span className={`size-8 shrink-0 rounded-full ${busy ? "bg-danger" : "bg-accent"}`} />
      <span>
        <span className="block font-semibold">{busy ? "Busy" : "Idle"}</span>
        <span className="block font-mono text-sm">{busy ? "0x00000001" : "0x00000000"}</span>
      </span>
    </span>
  );
}

const EDGE: Record<Cell, string> = { busy: "border-danger", idle: "border-accent", note: "border-muted border-dashed" };

/** What was seen at each moment, left to right. */
function Row({ label, cells }: { label: string; cells: Cell[] }) {
  return (
    <div>
      <p className="mb-1 text-sm text-muted">{label}</p>
      <ol aria-label={`${label}: what was read at each moment`} className="grid grid-cols-6 gap-1.5 text-center text-sm font-medium">
        {Array.from({ length: MOMENTS }, (_, i) => (
          <li key={i} className={`grid h-10 place-items-center rounded-lg border-2 ${cells[i] ? EDGE[cells[i]] : "border-border"}`}>
            {cells[i]}
          </li>
        ))}
      </ol>
    </div>
  );
}
