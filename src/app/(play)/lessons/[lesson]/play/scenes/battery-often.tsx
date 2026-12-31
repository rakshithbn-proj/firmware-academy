import { averageUa, days } from "@/lib/play/battery-model";
import { Pick } from "./pick";

const CHOICES = [
  { label: "Always awake", s: 0, says: "It never sleeps. After a **weekend**, the battery is empty." },
  { label: "Every second", s: 1, says: "The one from the film. Better, but not enough." },
  { label: "Every 2 s", s: 2, says: "Half as often awake, so **two years** are possible. You notice an open window 2 seconds later at most." },
  { label: "Every 10 s", s: 10, says: "Longer than needed. Being awake costs as little as sleeping now, so waking up **even less often** hardly helps any more." },
];

/** How often the sensor wakes up, against how long the battery lasts. */
export function HowOftenAwake() {
  return (
    <Pick
      id="often"
      options={CHOICES.map(({ label, s, says }) => {
        const d = Math.round(days(averageUa(s)));
        return {
          label,
          says,
          rows: [
            { name: "Average", value: `${Math.round(averageUa(s))} µA` },
            { name: "Lasts", value: `${d} of 730 days`, tone: d >= 730 ? "good" : "bad" },
          ],
        };
      })}
    />
  );
}
