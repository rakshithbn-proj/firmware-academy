import { average, middle } from "@/lib/play/vote-model";
import { Pick } from "./pick";

const CASES = [
  { label: "All fine", v: [2, 2.1, 1.9], says: "Small differences are normal. Both ways give 2." },
  { label: "C says 50", v: [2, 2.1, 50], says: "The average is pulled up to 18, and the plane would push its nose down. The **middle** doesn't care." },
  { label: "C says -40", v: [2, 2.1, -40], says: "The other way round. The average is -12, and the middle is still right." },
  { label: "B and C say 50", v: [2, 50, 50], says: "Now two are wrong **in the same way**, perhaps because both are frozen. Two against one: the vote believes the wrong ones. Against that, only a **different kind** of sensor helps." },
];
const near = (x: number) => (Math.abs(x - 2) < 1 ? "good" : "bad");

/** Average against middle value, with zero, one and two wrong sensors. */
export function AverageOrMiddle() {
  return (
    <Pick
      id="vote"
      options={CASES.map(({ label, v, says }) => ({
        label,
        says,
        rows: [
          { name: "Average", value: average(v).toFixed(1), tone: near(average(v)) },
          { name: "Middle", value: middle(v).toFixed(1), tone: near(middle(v)) },
        ],
      }))}
    >
      {(n) => (
        <p className="flex justify-between font-mono text-sm">
          {CASES[n].v.map((x, i) => (
            <span key={i} className={near(x) === "good" ? "" : "font-semibold text-danger"}>
              {"ABC"[i]}: {x}
            </span>
          ))}
        </p>
      )}
    </Pick>
  );
}
