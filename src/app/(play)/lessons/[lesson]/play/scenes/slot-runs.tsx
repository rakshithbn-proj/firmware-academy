import { Pick } from "./pick";

const RUNS = [
  { label: "Cache full", usual: 26, slowest: 249, says: "Everything the step reads is already in the core's cache. Usually it's very quick. But one of the 200 runs took nearly **ten times** as long, because the chip had something of its own to do in between." },
  { label: "Same again", usual: 26, slowest: 144, says: "The same test a second time. The usual time is the same, and the slowest is quite different. So the slowest you've **seen** isn't the slowest there **is**." },
  { label: "Cache empty", usual: 125, slowest: 413, says: "Now everything comes from the slow memory first. The same code is nearly **five times** slower. That happens in the plane too, whenever another job has used the cache before." },
];

/** Three measurements of the same code, 200 runs each. */
export function ThreeMeasurements() {
  return (
    <Pick
      id="runs"
      cols="grid-cols-3"
      options={RUNS.map(({ label, usual, slowest, says }) => ({
        label,
        says,
        rows: [
          { name: "Usual time", value: `${usual} µs` },
          { name: "Slowest of 200", value: `${slowest} µs`, tone: "bad" },
        ],
      }))}
    >
      {(n) => (
        <span className="relative block h-6 overflow-hidden rounded-md bg-surface-2" aria-hidden>
          <span className="absolute inset-y-0 left-0 bg-danger" style={{ width: `${RUNS[n].slowest / 5}%` }} />
          <span className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${RUNS[n].usual / 5}%` }} />
        </span>
      )}
    </Pick>
  );
}
