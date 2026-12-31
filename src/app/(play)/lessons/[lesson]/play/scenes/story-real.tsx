import { Pick } from "./pick";

const PARTS = [
  { label: "Situation", said: "We had a tight schedule.", real: "Eight weeks before production started, 3 of 100 devices didn't start at -20 °C.", know: "what was at risk", says: "One moment, and **two numbers**. Everybody understands at once how bad it was." },
  { label: "Task", said: "There were lots of problems.", real: "I was asked to find the cause and solve it.", know: "what your job was", says: "One sentence. Now it's clear that it was **yours**." },
  { label: "Action", said: "We all worked hard.", real: "I put 40 boards into the cold chamber and measured each start. The memory needed longer than the firmware waited.", know: "how you work", says: "Now there's an **\"I\"**. And they see that you measure before you repair." },
  { label: "Result", said: "The customer was happy.", real: "0 of 2000 failed after that. Two other projects use my test today.", know: "what it was worth", says: "A number that anybody can check. And that others **use** it counts even more in senior jobs." },
];

/** The same story, part by part: what was said, and what really happened. */
export function VagueOrReal() {
  return (
    <Pick id="real" options={PARTS.map(({ label, know, says }) => ({ label, says, rows: [{ name: "Now they know", value: know, tone: "good" as const }] }))}>
      {(n) => (
        <div className="flex flex-col gap-2">
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-muted">&quot;{PARTS[n].said}&quot;</p>
          <p className="rounded-xl bg-accent-soft px-3 py-2">&quot;{PARTS[n].real}&quot;</p>
        </div>
      )}
    </Pick>
  );
}
