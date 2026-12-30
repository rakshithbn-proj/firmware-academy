import { AT_ONCE, FASTER_CODE, FIRST, longest, type Stage } from "@/lib/play/pedal-model";
import { Pick } from "./pick";

const IDEAS: { label: string; stages: Stage[]; says: string }[] = [
  { label: "As it is", stages: FIRST, says: "Most of the time, the value isn't being worked on. It's **waiting** for its turn." },
  { label: "Code twice as fast", stages: FASTER_CODE, says: "Weeks of work on the calculation, 4 ms down to 2. And the way is hardly shorter." },
  { label: "Start at once", stages: AT_ONCE, says: "The calculation starts **when the message arrives**, and sends its result right away. No waiting for a turn. Half the time." },
];

/** Two ideas for the way from pedal to brake: less work, or less waiting. */
export function WhatMakesItFaster() {
  return (
    <Pick
      id="faster"
      cols="grid-cols-3"
      options={IDEAS.map(({ label, stages, says }) => {
        const all = longest(stages);
        const work = stages.reduce((sum, s) => sum + s.work, 0);
        return {
          label,
          says,
          rows: [
            { name: "Waiting", value: `${all - work} ms` },
            { name: "Work", value: `${work} ms` },
            { name: "Longest way", value: `${all} ms`, tone: all < 20 ? "good" : undefined },
          ],
        };
      })}
    />
  );
}
