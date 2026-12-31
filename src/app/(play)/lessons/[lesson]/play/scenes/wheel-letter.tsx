import { letter } from "@/lib/play/wheel-model";
import { Pick } from "./pick";

const EVENTS: { label: string; bad: number; often: number; hard: number; says: string }[] = [
  { label: "Turns by itself, motorway", bad: 3, often: 4, hard: 3, says: "The one from the film. All code that prevents this is written with **the most care**." },
  { label: "No more help, motorway", bad: 2, often: 4, hard: 2, says: "The wheel gets heavy. At high speed you need little force, so most drivers **manage**. Less bad, so less strict." },
  { label: "Turns a little, parking", bad: 1, often: 4, hard: 1, says: "At walking speed you just stop. **The same fault** in another situation gets another letter. So the strictest one counts." },
];

/** Three events in the same car, rated with the three questions. */
export function WhichLetter() {
  return (
    <Pick
      id="letter"
      cols="grid-cols-3"
      options={EVENTS.map(({ label, bad, often, hard, says }) => {
        const l = letter(bad, often, hard);
        return {
          label,
          says,
          rows: [
            { name: "Bad + often + hard", value: `${bad} + ${often} + ${hard} = ${bad + often + hard}` },
            { name: "Letter", value: l, tone: l === "D" ? "bad" : "good" },
          ],
        };
      })}
    />
  );
}
