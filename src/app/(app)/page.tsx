import Link from "next/link";
import { Icon } from "@/components/icons";
import { ProgressBar } from "@/components/ui";
import { monthToDateSpend } from "@/lib/ai/budget";
import { continueLesson, overallProgress } from "@/lib/db/queries/curriculum";
import { dueCount } from "@/lib/db/queries/flashcards";
import { todayView } from "@/lib/db/queries/plan";
import { TodayCard } from "@/components/today";
import { activitySummary } from "@/lib/db/queries/progress";
import { lessonStats } from "@/lib/db/queries/library";
import { revisionQueue, weakTopics } from "@/lib/learning/recommend";
import { RevisionCard, WeakTopicsCard } from "@/components/recommendations";
import { aiMode, env } from "@/lib/env";
import { PLAN_DAYS } from "@/lib/learning/plan";

export default async function DashboardPage() {
  const [next, progress, activity, due, spent, stats, today] = await Promise.all([
    continueLesson(),
    overallProgress(),
    activitySummary(),
    dueCount(),
    monthToDateSpend(),
    lessonStats(),
    todayView(),
  ]);
  const weak = weakTopics(stats, 3);
  const revision = revisionQueue(stats, new Date(), 3);
  const budget = env().AI_MONTHLY_BUDGET_USD;
  const mode = aiMode();
  const maxWeekXp = Math.max(50, ...activity.week.map((d) => d.xp));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Firmware Academy</h1>

      {today && today.day <= PLAN_DAYS ? (
        <TodayCard today={today}>
          <Link href="/plan" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm text-accent" data-testid="today-plan-link">
            Open week {today.week} of the plan
            <Icon name="arrowRight" className="size-4" />
          </Link>
        </TodayCard>
      ) : (
        !today && (
          <Link href="/plan" className="card flex items-center gap-3" data-testid="today-start-plan">
            <Icon name="target" className="size-5 shrink-0 text-muted" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold">Get a daily list</span>
              <span className="block text-muted">Start the 90-day interview plan to see what to do today within your time budget.</span>
            </span>
            <Icon name="arrowRight" className="size-4 text-muted" />
          </Link>
        )
      )}

      {next ? (
        <Link
          href={`/lessons/${next.slug}`}
          className="card block transition-transform active:scale-[0.99]"
        >
          <p className="text-sm text-muted">{next.status === "in_progress" ? "Continue" : "Up next"}</p>
          <p className="mt-1 text-xl leading-snug font-bold">{next.title}</p>
          <p className="mt-0.5 text-sm text-muted">
            {next.trackTitle} · {next.moduleTitle}
          </p>
          <span className="btn-primary mt-4 w-full">
            {next.status === "in_progress" ? "Resume lesson" : "Start lesson"}
            <Icon name="arrowRight" className="size-4" />
          </span>
        </Link>
      ) : (
        <div className="card">
          <p className="text-lg font-bold">All {progress.total} lessons completed</p>
          <p className="text-sm text-muted">Due cards and lessons due for revision still show up here.</p>
        </div>
      )}

      <Link href="/review" className="card flex min-h-14 items-center gap-3" data-testid="dashboard-review">
        <Icon name="cards" className="size-5 shrink-0 text-muted" />
        <span className="flex-1 font-semibold">Due cards</span>
        <span className="font-semibold tabular-nums" data-testid="due-count">
          {due}
        </span>
        <Icon name="arrowRight" className="size-4 text-muted" />
      </Link>

      {(weak.length > 0 || revision.length > 0) && (
        <div className={`grid gap-4 ${weak.length > 0 && revision.length > 0 ? "lg:grid-cols-2" : ""}`}>
          {weak.length > 0 && <WeakTopicsCard items={weak} />}
          {revision.length > 0 && <RevisionCard items={revision} />}
        </div>
      )}

      {next && (
        <div className="card">
          <div className="mb-2 flex items-center justify-between text-sm">
            <h2 className="font-semibold">Lessons completed</h2>
            <span className="text-muted tabular-nums">
              {progress.completed} of {progress.total}
            </span>
          </div>
          <ProgressBar value={progress.completed} max={progress.total} label="Lessons completed" />
        </div>
      )}

      <div className="card">
        <div className="mb-3 flex items-baseline justify-between gap-3 text-sm">
          <h2 className="font-semibold">This week</h2>
          <span className="text-muted">{activity.todayXp} XP today</span>
        </div>
        <div className="flex h-20 items-end gap-2" role="img" aria-label={`XP per day, last 7 days: ${activity.week.map((d) => d.xp).join(", ")}`}>
          {activity.week.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
              <div
                className={`w-full rounded-md ${d.xp > 0 ? "bg-accent" : "bg-surface-2"}`}
                style={{ height: `${Math.max(6, (d.xp / maxWeekXp) * 64)}px` }}
                title={`${d.day}: ${d.xp} XP`}
              />
              <span className="text-[10px] text-muted">
                {new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" })}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          Day streak: <span data-testid="streak">{activity.streak}</span>, best {activity.longest}
        </p>
      </div>

      <Link href="/settings" className="card flex items-center justify-between text-sm">
        <span>AI spend this month</span>
        <span className="font-semibold">
          {mode !== "live" ? (
            <span className="chip">{mode === "mock" ? "mock mode" : "AI off"}</span>
          ) : (
            <>
              ${spent.toFixed(2)} <span className="font-normal text-muted">/ ${budget.toFixed(0)}</span>
            </>
          )}
        </span>
      </Link>
    </div>
  );
}
