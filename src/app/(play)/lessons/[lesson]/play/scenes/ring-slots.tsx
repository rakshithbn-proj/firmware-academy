import { hex } from "@/lib/play/address";
import { isWaiting, type Ring } from "@/lib/play/ring-model";

export const h = (n: number) => `0x${hex(n, 1)}`;

/** The four slots. A freed slot still shows its old job, because freeing doesn't erase it. */
export function Slots({ ring }: { ring: Ring }) {
  return (
    <ol className="grid grid-cols-4 gap-2 text-center" aria-label="The ring's four slots" data-testid="slots">
      {ring.jobs.map((job, slot) => {
        const waiting = isWaiting(ring, slot);
        return (
          <li key={slot} className={`rounded-xl border-2 bg-surface py-1.5 ${waiting ? "border-accent" : "border-dashed border-muted"}`}>
            <span className="block text-xs text-muted">slot {slot}</span>{" "}
            <span className={`block min-h-6 font-mono ${waiting ? "font-semibold" : "text-muted"}`}>{job !== null && h(job)}</span>{" "}
            <span className={`block text-xs ${waiting ? "text-accent" : "text-muted"}`}>{waiting ? "waiting" : "free"}</span>
          </li>
        );
      })}
    </ol>
  );
}
