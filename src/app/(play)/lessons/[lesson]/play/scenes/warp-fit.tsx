import { perWarp, warpsThatFit } from "@/lib/play/warp-model";
import { hex } from "@/lib/play/address";
import { Pick } from "./pick";

const SAYS: [number, string][] = [
  [32, "32 threads with 32 registers each: `0x400` for one warp. All **64** warps fit."],
  [34, "34 × 32 is `0x440`. The core rounds that up to the next `0x100`, so `0x500`. `0x10000 / 0x500` is 51 warps, but they come in groups of 8: **48**."],
  [64, "Twice the registers, half the warps."],
  [128, "Only **16** warps. If they all wait for memory at once, the core does nothing."],
];

/** Registers per thread decide how many warps one core can hold. */
export function HowManyFit() {
  return (
    <Pick
      id="fit"
      cols="grid-cols-4"
      options={SAYS.map(([n, says]) => {
        const warps = warpsThatFit(n);
        return {
          label: String(n),
          says,
          rows: [
            { name: "One warp needs", value: `0x${hex(perWarp(n), 3)}` },
            { name: "Warps that fit", value: `${warps} of 64`, tone: warps === 64 ? "good" : "bad" },
          ],
        };
      })}
    >
      {(n) => (
        <span className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1" aria-hidden>
          {Array.from({ length: 64 }, (_, i) => (
            <span key={i} className={`h-4 rounded-[3px] ${i < warpsThatFit(SAYS[n][0]) ? "bg-accent" : "border border-border bg-surface-2"}`} />
          ))}
        </span>
      )}
    </Pick>
  );
}
