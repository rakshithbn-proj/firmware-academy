import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, ProgressBar } from "@/components/ui";
import { answerEvidence, attemptEvidence, drillHistory, recentSimulations } from "@/lib/db/queries/interview";
import { drills, drillsIn } from "@/lib/learning/drill-bank";
import { CATEGORY_TITLES, LEVEL_TITLES, MODE_TITLES } from "@/lib/learning/drills";
import { getRole, readinessReport, ROLES, VERDICT_TITLES } from "@/lib/learning/readiness";
import { startDrillAction, startLoopAction } from "./actions";

export const metadata: Metadata = { title: "Interview readiness" };

const pct = (x: number | null | undefined) => (x === null || x === undefined ? "–" : `${Math.round(100 * x)}%`);

export default async function InterviewPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
  const { role: roleParam } = await searchParams;
  const role = getRole(Array.isArray(roleParam) ? roleParam[0] : roleParam);
  const now = new Date();
  const [attempts, answers, history, loops] = await Promise.all([
    attemptEvidence(now),
    answerEvidence(now),
    drillHistory(),
    recentSimulations(),
  ]);
  const report = readinessReport(drills, attempts, answers, role, now);
  const r = report.role;
  const cal = report.calibration;

  return (
    <>
      <PageHeader
        title="Interview readiness"
        subtitle="Timed drills with hidden follow-ups, honest self-scoring, and a score that rehearsal cannot inflate."
        back={{ href: "/practice", label: "Practice" }}
      />

      <nav aria-label="Target role" className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {ROLES.map((x) => (
          <Link
            key={x.slug}
            href={`/interview?role=${x.slug}`}
            className={`chip shrink-0 ${x.slug === role.slug ? "chip-accent" : ""}`}
            aria-current={x.slug === role.slug ? "page" : undefined}
            data-testid={`role-${x.slug}`}
          >
            {x.title}
          </Link>
        ))}
      </nav>

      <section className="card mb-4" data-testid="readiness">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{role.title}</p>
        <p className="text-xs text-muted">{role.examples}</p>
        <div className="mt-3 flex items-end gap-3">
          <p className="text-5xl font-bold tabular-nums" data-testid="readiness-score">
            {r.score}
          </p>
          <p className="mb-1.5">
            <span className="chip" data-testid="readiness-verdict">
              {VERDICT_TITLES[r.verdict]}
            </span>
          </p>
        </div>
        <div className="mt-2">
          <ProgressBar value={r.score} max={100} label="Role readiness" />
        </div>
        {r.blockers.length > 0 && (
          <ul className="mt-3 list-disc pl-5 text-sm text-muted" data-testid="readiness-blockers">
            {[...new Set(r.blockers)].slice(0, 4).map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm font-semibold">Work on next</p>
        <ul className="mt-1 flex flex-wrap gap-2 text-sm">
          {r.gaps.map((g) => (
            <li key={g.category}>
              <a href={`#cat-${g.category}`} className="chip">
                {CATEGORY_TITLES[g.category]} · {g.score}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted" data-testid="calibration">
          Calibration: {cal.sure ? `${pct(cal.sureAccuracy)} of ${cal.sure} "Sure" answers right` : "no rated answers yet"}
          {cal.knowledge !== null && ` · confidence-weighted knowledge ${cal.knowledge}`}
          {cal.multiplier < 1 && ` · overconfidence penalty ×${cal.multiplier.toFixed(2)}`}
        </p>
      </section>

      <section className="card mb-6">
        <h2 className="font-semibold">Mock interview loop</h2>
        <p className="mt-1 text-sm text-muted">
          Four timed rounds chosen for this role: three technical areas you have not practised recently or score weakly in, plus a
          behavioural round.
        </p>
        <form action={startLoopAction} className="mt-3">
          <input type="hidden" name="role" value={role.slug} />
          <button type="submit" className="btn-primary" data-testid="start-loop">
            Start a mock loop
          </button>
        </form>
        {loops.length > 0 && (
          <ul className="mt-3 divide-y divide-border text-sm">
            {loops.map((l) => (
              <li key={l.id}>
                <Link href={`/interview/loop/${l.id}`} className="flex min-h-11 items-center justify-between gap-3">
                  <span className="truncate">{l.role}</span>
                  <span className="shrink-0 text-muted">
                    {l.done}/{l.rounds} scored · {l.startedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/interview/stories" className="card mb-6 flex min-h-14 items-center justify-between gap-3" data-testid="story-bank-link">
        <span>
          <span className="block font-semibold">Story bank</span>
          <span className="block text-sm text-muted">Write your own stories for behavioural rounds and practise telling them</span>
        </span>
        <span aria-hidden className="text-muted">
          ›
        </span>
      </Link>

      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Areas and drills</h2>
      <div className="mb-6 flex flex-col gap-3">
        {report.categories.map((c) => (
          <details key={c.category} id={`cat-${c.category}`} className="card" data-testid={`category-${c.category}`}>
            <summary className="flex cursor-pointer list-none flex-col gap-2">
              <span className="flex items-center justify-between gap-3">
                <span className="font-semibold">{CATEGORY_TITLES[c.category]}</span>
                <span className="shrink-0 text-sm tabular-nums" data-testid={`category-score-${c.category}`}>
                  {c.score}
                </span>
              </span>
              <ProgressBar value={c.score} max={100} label={`${CATEGORY_TITLES[c.category]} readiness`} />
              <span className="text-xs text-muted">
                {c.levelReached ? `Passed timed at ${LEVEL_TITLES[c.levelReached]}` : "No timed pass yet"} · {c.attempted}/{c.total} drills
                practised · weight {role.weights[c.category]} for this role
              </span>
            </summary>
            <ul className="mt-3 flex flex-col gap-3">
              {drillsIn(c.category).map((d) => {
                const s = report.stats.get(d.slug);
                return (
                  <li key={d.slug} className="rounded-xl bg-surface-2 p-3" data-testid={`drill-${d.slug}`}>
                    <p className="text-xs text-muted">
                      {LEVEL_TITLES[d.level]} · {d.minutes} min + follow-ups
                      {d.code && " · code is run against tests"}
                    </p>
                    <p className="font-medium">{d.title}</p>
                    {s && (
                      <p className="text-xs text-muted">
                        Score {pct(s.score)} · {s.attempts} attempt{s.attempts === 1 ? "" : "s"}
                        {s.rehearsed ? " · rehearsed: capped at 85 %" : ""}
                      </p>
                    )}
                    <form action={startDrillAction} className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="drill" value={d.slug} />
                      <button
                        type="submit"
                        name="mode"
                        value="timed"
                        className="btn-primary min-w-20"
                        data-testid={`start-${d.slug}-timed`}
                      >
                        Timed
                      </button>
                      <button type="submit" name="mode" value="untimed" className="btn-secondary" data-testid={`start-${d.slug}-untimed`}>
                        Untimed
                      </button>
                      <button type="submit" name="mode" value="study" className="btn-secondary" data-testid={`start-${d.slug}-study`}>
                        Study
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>

      <section className="mb-6" data-testid="drill-history">
        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recent attempts</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">No attempts yet. Start with a timed drill in your weakest core area.</p>
        ) : (
          <ul className="card divide-y divide-border p-0">
            {history.map((h) => (
              <li key={h.id}>
                <Link href={`/interview/attempt/${h.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{h.title}</span>
                    <span className="text-xs text-muted">
                      {MODE_TITLES[h.mode].split(" ")[0]} · {h.startedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      {h.tests && ` · tests ${h.tests.status === "passed" ? "passed" : "failed"}`}
                    </span>
                  </span>
                  <span className="chip shrink-0">
                    {h.status !== "review" ? "In progress" : h.mode === "study" ? "Studied" : h.score === null ? "Rate it" : pct(h.score)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="card mb-6 text-sm" data-testid="scoring-rules">
        <summary className="cursor-pointer font-semibold">How the score works (and why memorising will not move it)</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>Each attempt draws two follow-up questions at random, hidden until your main answer is in. They are 40 % of the attempt.</li>
          <li>
            Where the answer is code, it runs against hidden tests. The result is half of the main score, and code that fails a test keeps the
            attempt at 65 % or less, below a pass.
          </li>
          <li>Missing a critical rubric point caps the attempt at 50 %, as it would fail the round.</li>
          <li>
            Study mode shows the answer and scores nothing. Untimed attempts count half. Levels are only earned with a timed pass (≥ 70 %).
          </li>
          <li>
            A category&apos;s score is capped by the highest level you have passed: foundation drills alone cannot make you senior-ready.
          </li>
          <li>Repeating a drill counts less each time; three or more attempts in 30 days caps that drill at 85 %.</li>
          <li>Breadth matters: a category needs at least three different drills.</li>
          <li>Evidence fades with a 45-day half-life, so the score reflects what you can do now.</li>
          <li>
            Quiz and drill confidence ratings feed calibration: if more than 10 % of your &quot;Sure&quot; answers are wrong, the overall
            score is reduced (up to 30 %).
          </li>
          <li>Self-scoring only works if it is honest. Score against the rubric as a demanding interviewer would.</li>
        </ul>
      </details>
    </>
  );
}
