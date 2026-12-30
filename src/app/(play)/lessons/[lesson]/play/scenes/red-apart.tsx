import { sectors, used } from "@/lib/play/red-model";
import { Pick } from "./pick";

const SAYS: [number, string, string][] = [
  [0x4, "0x4", "Side by side, so **nothing is wasted**. The GPU puts the 32 reads together into 4 sectors. That's called **coalescing**."],
  [0x8, "0x8", "Every second number. Coalescing still works, but it needs twice the sectors."],
  [0x10, "0x10", "Two numbers per sector. Three quarters of the fetched bytes are thrown away."],
  [0x20, "0x20", "Every number has a sector of its own. It **can't get worse** than this."],
  [0x40, "0x40", "Our picture. Also a sector for each number, and the sectors in between aren't fetched at all."],
];

/** Distance between the numbers a warp reads, against the sectors it costs. */
export function HowFarApart() {
  return (
    <Pick
      id="apart"
      cols="grid-cols-5"
      options={SAYS.map(([apart, label, says]) => ({
        label,
        says,
        rows: [
          { name: "Sectors fetched", value: String(sectors(apart)) },
          { name: "Bytes really used", value: `${used(apart)} %`, tone: used(apart) === 100 ? "good" : used(apart) < 20 ? "bad" : undefined },
        ],
      }))}
    />
  );
}
