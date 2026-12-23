import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { DiagramView } from "@/components/diagram";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/ui";
import { getDesignSession } from "@/lib/db/queries/studio";
import { SECTION_TITLES, SESSION_PLANS, formatClock } from "@/lib/learning/design";
import { aiMode } from "@/lib/env";
import { requestReviewAction } from "../actions";
import { SelfAssessment } from "./self-assessment";
import { DesignWorkspace } from "./workspace";

export const metadata: Metadata = { title: "Design session" };

export default async function DesignSessionPage({ params }: { params: Promise<{ session: string }> }) {
  const { session } = await params;
  const id = Number(session);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const s = await getDesignSession(id);
  if (!s) notFound();
  const plan = SESSION_PLANS[s.duration];

  const header = (
    <PageHeader
      title={s.scenario.title}
      subtitle={`${s.duration}-minute ${plan.label.toLowerCase()} · ${plan.sections.length} sections`}
      back={{ href: "/studio", label: "Design Studio" }}
    />
  );
  const brief = (
    <details className="card mb-4" open={s.status === "in_progress"}>
      <summary className="cursor-pointer font-semibold">Brief and givens</summary>
      <p className="mt-2 text-sm">{s.scenario.brief}</p>
      <ul className="mt-2 list-disc pl-5 text-sm text-muted">
        {s.scenario.givens.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </details>
  );

  if (s.status === "in_progress") {
    return (
      <>
        {header}
        {brief}
        <DesignWorkspace
          id={s.id}
          startedAt={s.startedAt.toISOString()}
          durationMin={s.duration}
          sections={plan.sections.map(({ id: sid, minutes }) => ({
            id: sid,
            title: SECTION_TITLES[sid],
            minutes,
            prompts: s.scenario.sections[sid].prompts,
          }))}
          initial={s.answers}
          initialDiagram={s.diagram}
        />
      </>
    );
  }

  const usedMs = (s.submittedAt ?? s.updatedAt).getTime() - s.startedAt.getTime();
  const overMs = usedMs - s.duration * 60_000;
  const mode = aiMode();
  const reviewById = new Map(s.review?.items.map((i) => [i.id, i]) ?? []);

  return (
    <>
      {header}
      <div className="card mb-4 flex flex-wrap items-center gap-x-6 gap-y-2" data-testid="session-summary">
        <div>
          <p className="text-xs text-muted">Time used</p>
          <p className="font-semibold">
            {formatClock(usedMs).replace("+", "")}
            {overMs > 0 && <span className="ml-1 text-sm text-danger">({formatClock(overMs).replace("+", "")} over)</span>}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Self-assessment</p>
          <p className="font-semibold" data-testid="self-score">
            {s.score.percent !== null ? `${s.score.percent}%` : `${s.score.scored}/${s.score.total} rated`}
          </p>
        </div>
      </div>
      {brief}

      <h2 className="mb-2 text-lg font-semibold">Your answer vs. the reference points</h2>
      <div className="mb-6 flex flex-col gap-3">
        {plan.sections.map(({ id: sid }) => (
          <section key={sid} className="card" data-testid={`review-${sid}`}>
            <h3 className="font-semibold">{SECTION_TITLES[sid]}</h3>
            <div className="mt-2 text-sm">
              {s.answers[sid]?.trim() ? <Markdown>{s.answers[sid]}</Markdown> : <p className="text-muted italic">Left blank.</p>}
            </div>
            {sid === "architecture" && s.diagram.trim() && (
              <div className="mt-3 flex flex-col gap-2">
                <DiagramView text={s.diagram} />
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer">Diagram as text</summary>
                  <pre className="mt-1 whitespace-pre-wrap">{s.diagram}</pre>
                </details>
              </div>
            )}
            <p className="mt-3 text-xs font-semibold tracking-wide text-muted uppercase">A strong answer covers</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {s.scenario.sections[sid].keyPoints.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <h2 className="mb-2 text-lg font-semibold">Self-assessment</h2>
      <p className="mb-3 text-sm text-muted">Rate honestly how well your answer covered each point. This drives your score.</p>
      <div className="card mb-6">
        <SelfAssessment
          id={s.id}
          items={s.rubric.map((r) => ({ id: r.id, label: r.label, sectionTitle: r.section === "general" ? "Overall" : SECTION_TITLES[r.section] }))}
          initial={s.selfScores}
        />
      </div>

      <h2 className="mb-2 text-lg font-semibold">AI review</h2>
      <div className="card mb-6" data-testid="ai-review">
        {s.review ? (
          <div className="flex flex-col gap-3 text-sm">
            <p>{s.review.summary}</p>
            <ul className="flex flex-col gap-2">
              {s.rubric.map((r) => {
                const item = reviewById.get(r.id);
                if (!item) return null;
                return (
                  <li key={r.id} className="rounded-xl bg-surface-2 p-3">
                    <p className="font-medium">
                      <span className="chip mr-2">{["Missed", "Partly", "Covered"][item.score]}</span>
                      {r.label}
                    </p>
                    <p className="mt-1 text-muted">{item.comment}</p>
                  </li>
                );
              })}
            </ul>
            <div>
              <p className="font-semibold">Improve next time</p>
              <ul className="mt-1 list-disc pl-5">
                {s.review.improvements.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : mode === "off" ? (
          <p className="text-sm text-muted" data-testid="ai-review-off">
            AI review is unavailable on this server (no API key). The reference points and self-assessment above are the complete
            review.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">
              Get a rubric-based critique of what you wrote{mode === "mock" ? " (mock mode: no real AI call)" : ""}.
            </p>
            <ActionButton
              action={requestReviewAction}
              fields={{ id: String(s.id) }}
              label="Review my design"
              pendingLabel="Reviewing…"
              icon="sparkles"
              testId="request-review"
            />
          </div>
        )}
      </div>
    </>
  );
}
