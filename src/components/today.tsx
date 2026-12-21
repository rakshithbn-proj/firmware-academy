import Link from "next/link";
import { Icon } from "./icons";
import type { ItemView } from "@/lib/db/queries/plan";
import type { TodayPlan } from "@/lib/learning/plan";

const KIND = { lesson: "Lesson", exercise: "Exercise", drill: "Drill", scenario: "Studio", loop: "Mock loop", weakest: "Retake" } as const;

/** Today's list from the 90-day plan (PW-14). Server component; the budget form lives on /plan. */
export function TodayCard({ today, children }: { today: TodayPlan<ItemView>; children?: React.ReactNode }) {
  const empty = !today.cards && today.entries.length === 0;
  return (
    <section className="card" data-testid="today">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Today</h2>
        <span className="text-xs text-muted" data-testid="today-minutes">
          {today.totalMinutes} of {today.budget} min
        </span>
      </div>
      {today.behind > 0 && (
        <p className="mt-1 text-sm text-muted" data-testid="today-behind">
          Catching up: {today.behind} item{today.behind === 1 ? "" : "s"} left from earlier weeks come first.
        </p>
      )}
      {empty ? (
        <p className="mt-2 text-sm text-muted" data-testid="today-empty">
          {today.next
            ? `Nothing fits ${today.budget} minutes today. Next up needs ${today.next.minutes}: ${today.next.item.title}.`
            : "Nothing left for today. This week's items are done or spread over the coming days."}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2" data-testid="today-list">
          {today.cards && (
            <li>
              <Link
                href="/review"
                className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-2 p-3 text-sm"
                data-testid="today-cards"
              >
                <Icon name="cards" className="size-4 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  Review {today.cards.count} due card{today.cards.count === 1 ? "" : "s"}
                </span>
                <span className="shrink-0 text-xs text-muted">{today.cards.minutes} min</span>
              </Link>
            </li>
          )}
          {today.entries.map((e, i) => (
            <li key={`${e.item.kind}-${e.week}-${i}`}>
              <Link
                href={e.item.href}
                className="flex min-h-11 items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm"
                data-testid="today-item"
              >
                <Icon name="circle" className="mt-0.5 size-4 shrink-0 text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block">
                    <span className="mr-2 text-xs text-muted">{KIND[e.item.kind]}</span>
                    {e.item.title}
                  </span>
                  {e.overdue && <span className="block text-xs text-muted">From week {e.week}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted">{e.minutes} min</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!empty && today.next && (
        <p className="mt-2 text-xs text-muted">
          Doesn&apos;t fit today: {today.next.item.title} ({today.next.minutes} min).
        </p>
      )}
      {children}
    </section>
  );
}
