import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { designHistory } from "@/lib/db/queries/studio";
import { DURATIONS, SESSION_PLANS } from "@/lib/learning/design";
import { scenarios } from "@/lib/learning/design-scenarios";
import { startSessionAction } from "./actions";

export const metadata: Metadata = { title: "System Design Studio" };

const LEVEL: Record<string, string> = { mid: "Mid-level", senior: "Senior", staff: "Staff" };

export default async function StudioPage() {
  const history = await designHistory();
  return (
    <>
      <PageHeader
        title="System Design Studio"
        subtitle="Timed embedded system-design practice. Pick a scenario and a length; the sections scale with the time."
        back={{ href: "/practice", label: "Practice" }}
      />
      <section className="mb-6 grid gap-2 text-sm sm:grid-cols-4" aria-label="Session lengths">
        {DURATIONS.map((d) => (
          <div key={d} className="rounded-xl bg-surface-2 p-3">
            <p className="font-semibold">
              {d} min · {SESSION_PLANS[d].label}
            </p>
            <p className="text-muted">{SESSION_PLANS[d].sections.length} sections</p>
          </div>
        ))}
      </section>

      <ul className="flex flex-col gap-3">
        {scenarios.map((s) => (
          <li key={s.slug} className="card" data-testid="scenario">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">{LEVEL[s.level]}</p>
            <h2 className="mt-1 text-lg font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-muted">{s.brief}</p>
            <form action={startSessionAction} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="scenario" value={s.slug} />
              {DURATIONS.map((d) => (
                <button key={d} type="submit" name="duration" value={d} className="btn-secondary min-w-16" data-testid={`start-${s.slug}-${d}`}>
                  {d} min
                </button>
              ))}
            </form>
          </li>
        ))}
      </ul>

      <section className="mt-8" data-testid="studio-history">
        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Your sessions</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">No sessions yet.</p>
        ) : (
          <ul className="card divide-y divide-border p-0">
            {history.map((h) => (
              <li key={h.id}>
                <Link href={`/studio/${h.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{h.title}</span>
                    <span className="text-xs text-muted">
                      {h.durationMin} min · {h.startedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      {h.reviewed ? " · AI reviewed" : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm">
                    {h.status === "in_progress" ? (
                      <span className="chip-accent">In progress</span>
                    ) : h.score.percent !== null ? (
                      <span className="chip">{h.score.percent}%</span>
                    ) : (
                      <span className="chip">Self-check pending</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
