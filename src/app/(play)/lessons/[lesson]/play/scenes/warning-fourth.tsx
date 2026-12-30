import { FOURTH, typed, wanted } from "@/lib/play/warning-model";
import { Pick } from "./pick";

const word = (b: boolean) => (b ? "yes" : "no");
const CASES = [
  { label: "Low, sinking and stall", says: "Both say yes. But they'd say yes for **two reasons** at once, so you learn nothing about `low`." },
  { label: "Only low", says: "Both say no. Low but not sinking, for example just before landing. Passed, and the mistake is **still there**." },
  { label: "Only sinking", says: "The plane is high up and sinks a little, as on every flight. It must not warn, **but it does**. Found!" },
];

/** Three candidates for the fourth test, against the requirement and the typed code. */
export function FourthTest() {
  return (
    <Pick
      id="fourth"
      cols="grid-cols-3"
      options={CASES.map(({ label, says }, i) => {
        const right = wanted(FOURTH[i]);
        const got = typed(FOURTH[i]);
        return {
          label,
          says,
          rows: [
            { name: "Should it warn?", value: word(right) },
            { name: "Does it warn?", value: word(got) },
            { name: "Test", value: right === got ? "passed" : "failed: mistake found", tone: right === got ? undefined : "good" },
          ],
        };
      })}
    >
      {() => (
        <pre className="rounded-xl bg-surface-2 px-3 py-2 font-mono text-sm">
          {"wanted: (low && sinking) || stall\ntyped:  sinking || stall"}
        </pre>
      )}
    </Pick>
  );
}
