import { LIMIT_MS, timeToSafe } from "@/lib/play/wheel-model";
import { Pick } from "./pick";

const CHOICES = [
  { checks: 1, alarms: "often", says: "Very fast. But every small disturbance switches the help off, while you're driving. That's a **danger of its own**." },
  { checks: 3, alarms: "very rare", says: "A single disturbance does nothing, and there's time to spare." },
  { checks: 8, alarms: "never", says: "\"Fewer false alarms\" sounds like a small change. But now the motor is off **too late**, and the car is in the next lane." },
];

/** How many bad checks in a row, against false alarms and the 50 ms. */
export function HowManyBad() {
  return (
    <Pick
      id="checks"
      cols="grid-cols-3"
      options={CHOICES.map(({ checks, alarms, says }) => {
        const ms = timeToSafe(checks);
        return {
          label: String(checks),
          says,
          rows: [
            { name: "Motor off after", value: `${ms} of ${LIMIT_MS} ms`, tone: ms < LIMIT_MS ? "good" : "bad" },
            { name: "False alarms", value: alarms, tone: checks === 1 ? "bad" : "good" },
          ],
        };
      })}
    />
  );
}
