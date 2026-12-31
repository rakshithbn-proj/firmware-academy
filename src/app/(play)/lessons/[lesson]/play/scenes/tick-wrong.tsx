import { Pick } from "./pick";

const RUNS = [
  { label: "1 minute", wrong: "right", ok: true, says: "In the test on the desk, everything is fine." },
  { label: "1 hour", wrong: "1 s fast", ok: true, says: "Hardly anybody notices that." },
  { label: "1 day", wrong: "12 min fast", ok: false, says: "The steps are bigger now, and 0.1 is rounded **up** to 0.1016 each time." },
  { label: "100 hours", wrong: "3.6 h slow", ok: false, says: "And now it's rounded **down** to 0.09375. The mistake doesn't just grow, it even changes its direction." },
];

/** How wrong the float clock is after a minute, an hour, a day and 100 hours. The unit test recomputes it. */
export function HowWrong() {
  return (
    <Pick
      id="wrong"
      cols="grid-cols-4"
      options={RUNS.map(({ label, wrong, ok, says }) => ({
        label,
        says,
        rows: [{ name: "The clock is", value: wrong, tone: ok ? "good" : "bad" }],
      }))}
    />
  );
}
