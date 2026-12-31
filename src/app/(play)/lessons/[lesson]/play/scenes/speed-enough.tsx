import { Pick } from "./pick";

const NEEDS = 6;
/** Windows of flight control as [start, length] in ms, in a frame of 40. */
const CUTS: { label: string; windows: [number, number][]; says: string }[] = [
  { label: "One of 16 ms", windows: [[0, 16]], says: "More than enough in all. But in the **second half** of the frame, flight control never runs. For 24 ms nobody flies the plane." },
  { label: "Two of 5 ms", windows: [[0, 5], [20, 5]], says: "At the right times, but too short. It needs 6 ms, and is cut off each time." },
  { label: "Two of 8 ms", windows: [[0, 8], [20, 8]], says: "6 ms are needed, and 8 are there, in **every 20 ms**. The rest is a margin." },
];
const half = (windows: [number, number][], from: number) => windows.reduce((sum, [start, ms]) => sum + (start >= from && start < from + 20 ? ms : 0), 0);

/** Three ways to cut flight control's windows. */
export function EnoughPerPeriod() {
  return (
    <Pick
      id="enough"
      cols="grid-cols-3"
      options={CUTS.map(({ label, windows, says }) => ({
        label,
        says,
        rows: [0, 20].map((from) => {
          const ms = half(windows, from);
          return { name: `From ${from} to ${from + 20} ms`, value: `${ms} of ${NEEDS} ms`, tone: ms < NEEDS ? "bad" : "good" };
        }),
      }))}
    >
      {(n) => (
        <span className="relative block h-7 rounded-md bg-surface-2" aria-hidden>
          {CUTS[n].windows.map(([start, ms]) => (
            <span key={start} className="absolute inset-y-0 rounded-md bg-accent" style={{ left: `${start * 2.5}%`, width: `${ms * 2.5}%` }} />
          ))}
          <span className="absolute inset-y-0 left-1/2 border-l-2 border-dashed border-text" />
        </span>
      )}
    </Pick>
  );
}
