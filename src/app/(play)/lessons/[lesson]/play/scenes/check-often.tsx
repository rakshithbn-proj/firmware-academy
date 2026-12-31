import { perHour, TARGET } from "@/lib/play/check-model";
import { Pick } from "./pick";

const SAYS: [number, string][] = [
  [10, "A fault stays hidden for 5 hours on average. 100,000 × 100,000 / 5 is 2 billion: **twice as good** as needed."],
  [20, "Exactly at the limit. So 20 hours is the **longest** time between two tests."],
  [100, "The same parts, the same code. Five times as long between tests, so both are broken **five times as often**. Not safe enough."],
  [500, "**25 times** too often. A fault now has weeks to stay hidden."],
];
const once = (hours: number) => {
  const h = Math.round(1 / perHour(hours) / 1e6);
  return h >= 1000 ? `${h / 1000} billion h` : `${h} million h`;
};

/** How often the comparator is tested, against how often a wrong command gets through. */
export function HowOften() {
  return (
    <Pick
      id="often"
      cols="grid-cols-4"
      options={SAYS.map(([hours, says]) => ({
        label: `${hours} h`,
        says,
        rows: [
          { name: "Both broken: once in", value: once(hours), tone: perHour(hours) <= TARGET * 1.000001 ? "good" : "bad" },
          { name: "Limit", value: "1 billion h" },
        ],
      }))}
    />
  );
}
