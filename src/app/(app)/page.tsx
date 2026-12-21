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
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">Firmware Academy</p>
          <h1 className="text-2xl font-bold">Keep building</h1>
        </div>
        <div
          className="flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold shadow-sm ring-1 ring-border"
          title="Day streak"
        >
          <Icon name="flame" className={`size-5 ${activity.streak > 0 ? "text-orange-500" : "text-muted"}`} />
          <span data-testid="streak">{activity.streak}</span>
        </div>
      </header>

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
            <Icon name="target" className="size-5 shrink-0 text-accent" />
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
          className="card block bg-gradient-to-br from-accent-soft to-surface transition-transform active:scale-[0.99]"
        >
          <p className="text-xs font-semibold tracking-wide text-accent uppercase">
            {next.status === "in_progress" ? "Continue" : "Up next"}
          </p>
          <p className="mt-1 text-lg font-bold">{next.title}</p>
          <p className="mt-0.5 text-sm text-muted">
            {next.trackTitle} · {next.moduleTitle}
          </p>
          <span className="btn-primary mt-4 w-full">
            {next.status === "in_progress" ? "Resume lesson" : "Start lesson"}
            <Icon name="arrowRight" className="size-4" />
          </span>
        </Link>
      ) : (
        <div className="card text-center">
          <p className="text-lg font-bold">Curriculum complete 🎉</p>
          <p className="text-sm text-muted">Keep reviewing cards and asking the tutor.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/review" className="card block" data-testid="dashboard-review">
          <div className="flex items-center gap-2 text-muted">
            <Icon name="cards" className="size-5" />
            <span className="text-sm">Due cards</span>
          </div>
          <p className="mt-1 text-3xl font-bold" data-testid="due-count">
            {due}
          </p>
        </Link>
        <div className="card">
          <div className="flex items-center gap-2 text-muted">
            <Icon name="book" className="size-5" />
            <span className="text-sm">Lessons</span>
          </div>
          <p className="mt-1 text-3xl font-bold">
            {progress.completed}
            <span className="text-base font-medium text-muted">/{progress.total}</span>
          </p>
        </div>
      </div>

      {(weak.length > 0 || revision.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {weak.length > 0 && <WeakTopicsCard items={weak} />}
          {revision.length > 0 && <RevisionCard items={revision} />}
        </div>
      )}

      <div className="card">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold">Overall progress</span>
          <span className="text-muted">{progress.total ? Math.round((progress.completed / progress.total) * 100) : 0}%</span>
        </div>
        <ProgressBar value={progress.completed} max={progress.total} label="Overall progress" />
      </div>

      <div className="card">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="font-semibold">This week</span>
          <span className="text-muted">
            {activity.todayXp} XP today · best streak {activity.longest}
          </span>
        </div>
        <div className="flex h-20 items-end gap-2" aria-label="XP per day, last 7 days">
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
      </div>

      <Link href="/settings" className="card flex items-center justify-between text-sm">
        <span className="flex items-center gap-2">
          <Icon name="sparkles" className="size-5 text-accent" />
          AI spend this month
        </span>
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
