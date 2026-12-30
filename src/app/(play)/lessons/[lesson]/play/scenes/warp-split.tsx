import { SPLITS, turns, WARP } from "@/lib/play/warp-model";
import { Pick } from "./pick";

const SAYS = [
  "Both warps have pixels of both kinds. So each goes through both ways: **4 turns**, and half the threads always wait.",
  "In warp 0, all agree: one turn. Only warp 1 is mixed, and needs two. **3 turns**.",
  "Now each warp has only one kind. One turn each: **2 turns**. The `if` is still there, but it costs nothing. What counts is whether the threads of **one warp** agree.",
];

/** Two warps and three conditions: a warp needs two turns only when its own threads disagree. */
export function WhoGoesWhere() {
  return (
    <Pick
      id="split"
      cols="grid-cols-3"
      options={SPLITS.map((s, n) => ({
        label: s.label,
        says: SAYS[n],
        rows: [0, 1].map((w) => ({ name: `Warp ${w}`, value: turns(s.goes, w) === 1 ? "1 turn" : "2 turns", tone: turns(s.goes, w) === 1 ? "good" : "bad" })),
      }))}
    >
      {(n) => (
        <div className="flex flex-col gap-2" aria-hidden>
          {[0, 1].map((w) => (
            <div key={w} className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-sm font-semibold">Warp {w}</span>
              <span className="grid flex-1 grid-cols-[repeat(32,minmax(0,1fr))] gap-px">
                {Array.from({ length: WARP }, (_, i) => (
                  <span key={i} className={`h-6 rounded-[2px] ${SPLITS[n].goes(w * WARP + i) ? "bg-accent" : "bg-text"}`} />
                ))}
              </span>
            </div>
          ))}
        </div>
      )}
    </Pick>
  );
}
