import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader, ProgressBar } from "@/components/ui";
import { TodayCard } from "@/components/today";
import { dueCount } from "@/lib/db/queries/flashcards";
import { planView } from "@/lib/db/queries/plan";
import { getDrill } from "@/lib/learning/drill-bank";
import { CATEGORY_TITLES } from "@/lib/learning/drills";
import { DAILY_BUDGET_OPTIONS, diagnosticDrills, PLAN_DAYS, ROUTINE, todayPlan } from "@/lib/learning/plan";
import { ROLES, VERDICT_TITLES } from "@/lib/learning/readiness";
import { setDailyMinutesAction, startPlanAction } from "./actions";

export const metadata: Metadata = { title: "90-day plan" };

const PHASES = { 1: "Foundations", 2: "Depth", 3: "Simulation" } as const;
const KIND = { lesson: "Lesson", exercise: "Exercise", drill: "Drill", scenario: "Studio", loop: "Mock loop", weakest: "Retake" } as const;

function Routine() {
  return (
    <section className="card mb-6" data-testid="routine">
      <h2 className="font-semibold">Weekly rhythm</h2>
      <ul className="mt-2 flex flex-col gap-2 text-sm">
        {ROUTINE.map((r) => (
          <li key={r.what} className="flex flex-wrap gap-x-3">
            <span className="w-28 shrink-0 text-xs text-muted">
              {r.when}
              <br />
              {r.minutes} min · {r.device === "phone" ? "phone" : "desk"}
            </span>
            <span className="min-w-32 flex-1">{r.what}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function PlanPage() {
  const [v, due] = await Promise.all([planView(), dueCount()]);

  if (!v) {
    return (
      <>
        <PageHeader
          title="90-day interview plan"
          subtitle="13 weeks: foundations, depth in your weakest areas, then full mock loops."
          back={{ href: "/practice", label: "Practice" }}
        />
        <section className="card mb-4 text-sm">
          <p>
            Week 1 starts with a diagnostic: one timed drill in each of your target role&apos;s six most-tested areas. From week 5 the depth
            blocks are ordered by your role-weighted gaps at that point, then fixed. Pick the role you are interviewing for:
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {ROLES.map((r) => (
              <li key={r.slug}>
                <form action={startPlanAction} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 p-3">
                  <input type="hidden" name="role" value={r.slug} />
                  <span className="min-w-0">
                    <span className="block font-medium">{r.title}</span>
                    <span className="block text-xs text-muted">{r.examples}</span>
                  </span>
                  <button type="submit" className="btn-primary shrink-0" data-testid={`start-plan-${r.slug}`}>
                    Start
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
        <Routine />
      </>
    );
  }

  const { role, day, week, weeks, report } = v;
  const current = weeks[week - 1];
  const finished = day > PLAN_DAYS;
  const diagnostic = diagnosticDrills(role);
  const today = todayPlan({ weeks, day, dueCards: due, budgetMinutes: v.plan.dailyMinutes });

  return (
    <>
      <PageHeader title="90-day interview plan" subtitle={role.title} back={{ href: "/practice", label: "Practice" }} />

      <section className="card mb-4" data-testid="plan-status">
        <p className="text-sm text-muted">{finished ? "Plan complete" : `Day ${Math.max(1, day)} of ${PLAN_DAYS}`}</p>
        <p className="text-xl font-bold" data-testid="plan-week">
          Week {week}: {current.title}
        </p>
        <p className="mt-1 text-sm text-muted">
          Phase {current.phase}, {PHASES[current.phase]}. {current.goal}
        </p>
        <div className="mt-3">
          <ProgressBar value={Math.min(day, PLAN_DAYS)} max={PLAN_DAYS} label="Plan progress" />
        </div>
        <p className="mt-3 text-sm">
          Readiness for this role: <strong>{report.role.score}</strong> ({VERDICT_TITLES[report.role.verdict]}).{" "}
          <Link href={`/interview?role=${role.slug}`} className="text-accent underline">
            Details
          </Link>
        </p>
      </section>

      {!finished && (
        <div className="mb-4">
          <TodayCard today={today}>
            <form action={setDailyMinutesAction} className="mt-3 border-t border-border pt-3" data-testid="daily-budget">
              <p className="mb-2 text-xs text-muted">Daily time budget</p>
              <div className="flex flex-wrap gap-2">
                {DAILY_BUDGET_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="submit"
                    name="minutes"
                    value={m}
                    aria-pressed={m === today.budget}
                    className={`min-h-11 min-w-11 rounded-xl px-3 text-sm font-medium ${m === today.budget ? "bg-accent text-white dark:text-bg" : "bg-surface-2"}`}
                    data-testid={`budget-${m}`}
                  >
                    {m < 60 ? `${m}m` : `${m / 60}h`}
                  </button>
                ))}
              </div>
            </form>
          </TodayCard>
        </div>
      )}

      {week === 1 && (
        <section className="card mb-4" data-testid="diagnostic">
          <h2 className="font-semibold">Diagnostic (do these first, timed)</h2>
          <p className="mt-1 text-sm text-muted">
            Answer without looking anything up. A low score here is useful: it decides what weeks 5–10 cover first.
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {diagnostic.map((slug) => {
              const d = getDrill(slug)!;
              const done = report.stats.has(slug);
              return (
                <li key={slug} className="flex items-center gap-2">
                  <Icon name={done ? "check" : "circle"} className={`size-4 ${done ? "text-accent" : "text-muted"}`} />
                  <Link href={`/interview#cat-${d.category}`} className="underline">
                    {d.title}
                  </Link>
                  <span className="text-xs text-muted">{CATEGORY_TITLES[d.category]}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <ol className="mb-6 flex flex-col gap-3" data-testid="plan-weeks">
        {weeks.map((w) => (
          <li key={w.key}>
            <details className="card" open={w.number === week} data-testid={`week-${w.number}`}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-xs text-muted">
                    Week {w.number} · {PHASES[w.phase]}
                    {w.number === week ? " · this week" : ""}
                  </span>
                  <span className="block font-semibold">{w.title}</span>
                </span>
                <span className="chip shrink-0">
                  {w.done}/{w.items.length}
                </span>
              </summary>
              <p className="mt-2 text-sm text-muted">{w.goal}</p>
              {w.phase === 2 && v.provisional && <p className="mt-1 text-xs text-muted">Order is provisional until week 5 starts.</p>}
              <ul className="mt-3 flex flex-col gap-2">
                {w.items.map((it, i) => (
                  <li key={`${it.kind}-${i}`}>
                    <Link href={it.href} className="flex min-h-11 items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm">
                      <Icon
                        name={it.done ? "check" : "circle"}
                        className={`mt-0.5 size-4 shrink-0 ${it.done ? "text-accent" : "text-muted"}`}
                      />
                      <span className="min-w-0">
                        <span className="block">
                          <span className="mr-2 text-xs text-muted">{KIND[it.kind]}</span>
                          {it.title}
                        </span>
                        {it.detail && <span className="block text-xs text-muted">{it.detail}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ol>

      <Routine />
    </>
  );
}
