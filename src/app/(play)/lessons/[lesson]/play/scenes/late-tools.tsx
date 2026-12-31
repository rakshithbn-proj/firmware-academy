import { Pick } from "./pick";

const TOOLS = [
  { label: "`timer`", when: "to a few ms", sleep: false, says: "For limits like \"**no answer** after 500 ms\". Nobody minds if it's 503." },
  { label: "`hrtimer`", when: "very exactly", sleep: false, says: "For a rhythm that must be right, such as measuring **every millisecond**. `hr` stands for high resolution." },
  { label: "Work", when: "as soon as possible", sleep: true, says: "For jobs that need the slow bus, like the **reset**. A worker does it." },
  { label: "Delayed work", when: "to a few ms", sleep: true, says: "Both together: first a timer, then a worker. For **slow** jobs that should come later." },
];

/** Four kernel tools for "later": how exact, and may the code sleep? */
export function FourTools() {
  return (
    <Pick
      id="tools"
      options={TOOLS.map(({ label, when, sleep, says }) => ({
        label,
        says,
        rows: [
          { name: "When it runs", value: when },
          { name: "May it sleep?", value: sleep ? "yes" : "no", tone: sleep ? "good" : "bad" },
        ],
      }))}
    />
  );
}
