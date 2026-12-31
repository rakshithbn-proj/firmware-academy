import { GONE, LIMIT } from "@/lib/play/land-model";
import { Pick } from "./pick";

const DESIGNS = [
  { label: "One computer", gone: GONE.one, noticed: false, says: "Far too often. And a wrong one simply flies on." },
  { label: "One pair", gone: GONE.pair, noticed: true, says: "Mistakes are noticed. But there are **two** computers that can fail now, and either one switches the pair off. So it's gone twice as often." },
  { label: "Two pairs", gone: GONE.twoPairs, noticed: true, says: "One pair is gone once in 50,000 hours. Only 1 in 50,000 of those times, the other one goes in the same hour: 50,000 × 50,000 = 2.5 billion. That's **rarer than the limit**, and mistakes are noticed too." },
];
const once = (perHour: number) => {
  const h = Number((1 / perHour).toPrecision(2));
  return h >= 1e9 ? `${h / 1e9} billion h` : `${h.toLocaleString("en-US")} h`;
};

/** Three designs: is a mistake noticed, and how often does nobody fly? */
export function HowOftenGone() {
  return (
    <Pick
      id="gone"
      cols="grid-cols-3"
      options={DESIGNS.map(({ label, gone, noticed, says }) => ({
        label,
        says,
        rows: [
          { name: "A mistake is noticed", value: noticed ? "yes" : "no", tone: noticed ? "good" : "bad" },
          { name: "Nobody flies: once in", value: once(gone), tone: gone <= LIMIT ? "good" : "bad" },
        ],
      }))}
    />
  );
}
