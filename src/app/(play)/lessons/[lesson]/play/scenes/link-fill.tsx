import { timeInside } from "@/lib/play/link-model";
import { Pick } from "./pick";

const LEVELS: [number, string][] = [
  [0.5, "Half of the time the link is free. A message waits for 1 ms on average, then it's sent."],
  [0.8, "Only a bit more traffic, and it already takes 5 times the sending time."],
  [0.9, "From 80 to 90 %, the time has **doubled**. The link still isn't full."],
  [0.95, "And doubled again. This is your link today: 1 ms of sending, **19 ms of waiting**."],
];

/** How full the link is, against how long a message stays inside. */
export function FillItUp() {
  return (
    <Pick
      id="fill"
      cols="grid-cols-4"
      options={LEVELS.map(([full, says]) => {
        const ms = Math.round(timeInside(full));
        return {
          label: `${full * 100} %`,
          says,
          rows: [
            { name: "Sending", value: "1 ms" },
            { name: "Average time in the box", value: `${ms} ms`, tone: ms <= 5 ? "good" : "bad" },
          ],
        };
      })}
    />
  );
}
