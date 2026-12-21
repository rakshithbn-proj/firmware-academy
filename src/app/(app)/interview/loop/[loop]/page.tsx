import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { getSimulation } from "@/lib/db/queries/interview";
import { CATEGORY_TITLES, LEVEL_TITLES } from "@/lib/learning/drills";
import { startRoundAction } from "../../actions";

export const metadata: Metadata = { title: "Mock interview loop" };

export default async function LoopPage({ params }: { params: Promise<{ loop: string }> }) {
  const { loop } = await params;
  const id = Number(loop);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sim = await getSimulation(id);
  if (!sim) notFound();
  const next = sim.rounds.find((r) => !r.attempt || r.attempt.status !== "review");

  return (
    <>
      <PageHeader
        title="Mock interview loop"
        subtitle={`${sim.role.title} · ${sim.rounds.length} timed rounds`}
        back={{ href: `/interview?role=${sim.role.slug}`, label: "Interview readiness" }}
      />
      <p className="mb-4 text-sm text-muted">
        Take the rounds in order without looking anything up. Score each round honestly before moving on; the loop result appears when every
        round is scored.
      </p>
      <ol className="mb-6 flex flex-col gap-3" data-testid="loop-rounds">
        {sim.rounds.map((r, i) => (
          <li key={r.drill.slug} className="card" data-testid={`round-${i}`}>
            <p className="text-xs text-muted">
              Round {i + 1} · {CATEGORY_TITLES[r.drill.category]} · {LEVEL_TITLES[r.drill.level]} · {r.drill.minutes} min + follow-ups
            </p>
            <p className="font-semibold">{r.drill.title}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-sm text-muted">
                {!r.attempt
                  ? "Not started"
                  : r.attempt.status !== "review"
                    ? "In progress"
                    : r.attempt.score !== null
                      ? `Scored ${Math.round(100 * r.attempt.score)}%`
                      : "Needs scoring"}
              </span>
              {r.attempt ? (
                <Link href={`/interview/attempt/${r.attempt.id}`} className="btn-secondary">
                  Open
                </Link>
              ) : (
                <form action={startRoundAction}>
                  <input type="hidden" name="loop" value={sim.id} />
                  <input type="hidden" name="drill" value={r.drill.slug} />
                  <button
                    type="submit"
                    className={next?.drill.slug === r.drill.slug ? "btn-primary" : "btn-secondary"}
                    data-testid={`start-round-${i}`}
                  >
                    Start
                  </button>
                </form>
              )}
            </div>
          </li>
        ))}
      </ol>
      <section className="card" data-testid="loop-result">
        {sim.mean !== null ? (
          <>
            <p className="text-sm text-muted">Loop result</p>
            <p className="text-4xl font-bold">{Math.round(100 * sim.mean)}%</p>
            <p className="mt-1 text-sm text-muted">
              {sim.mean >= 0.75
                ? "A pass at this level in most loops: keep it fresh with new drills."
                : sim.mean >= 0.6
                  ? "Borderline: one weak round decides loops like this. Review the lowest round first."
                  : "Below the bar for this role today. Study the weakest areas, then run another loop in a week."}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">The result appears when every round is submitted and scored.</p>
        )}
      </section>
    </>
  );
}
