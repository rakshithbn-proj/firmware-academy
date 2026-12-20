import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/ui";
import { lessonTitles } from "@/lib/db/queries/curriculum";
import { getDrillAttempt } from "@/lib/db/queries/interview";
import { CATEGORY_TITLES, CONFIDENCE_LABELS, formatClock, LEVEL_TITLES, MODE_TITLES } from "@/lib/learning/drills";
import { AnswerStep, DrillSelfScore, FollowUpStep } from "./workspace";

export const metadata: Metadata = { title: "Interview drill" };

export default async function DrillAttemptPage({ params }: { params: Promise<{ attempt: string }> }) {
  const { attempt } = await params;
  const id = Number(attempt);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const a = await getDrillAttempt(id);
  if (!a) notFound();
  const d = a.drill;
  const timed = a.mode === "timed";
  const back = a.simulationId ? { href: `/interview/loop/${a.simulationId}`, label: "Mock loop" } : { href: "/interview", label: "Interview readiness" };

  const header = (
    <PageHeader
      title={d.title}
      subtitle={`${CATEGORY_TITLES[d.category]} · ${LEVEL_TITLES[d.level]} · ${MODE_TITLES[a.mode]}${a.mode === "study" ? "" : ` · ${Math.round(a.limitSec / 60)} min`}`}
      back={back}
    />
  );
  const prompt = (
    <section className="card mb-4" data-testid="drill-prompt">
      <Markdown className="text-sm">{d.prompt}</Markdown>
    </section>
  );

  if (a.status === "answering") {
    return (
      <>
        {header}
        {prompt}
        <AnswerStep id={a.id} startedAt={a.startedAt.toISOString()} limitSec={a.limitSec} timed={timed} />
      </>
    );
  }

  if (a.status === "follow_ups") {
    return (
      <>
        {header}
        <details className="card mb-4">
          <summary className="cursor-pointer font-semibold">Question and your answer</summary>
          <div className="mt-2 text-sm">
            <Markdown className="text-sm">{d.prompt}</Markdown>
            <p className="mt-3 text-xs font-semibold tracking-wide text-muted uppercase">You answered</p>
            <p className="whitespace-pre-wrap">{a.answer || "(blank)"}</p>
          </div>
        </details>
        <FollowUpStep
          id={a.id}
          startedAt={a.startedAt.toISOString()}
          limitSec={a.limitSec}
          timed={timed}
          followUps={a.followUps.map((f) => ({ id: f.id, question: f.question }))}
        />
      </>
    );
  }

  const study = a.mode === "study";
  const titles = await lessonTitles(d.lessons);
  const usedMs = (a.submittedAt ?? a.updatedAt).getTime() - a.startedAt.getTime();
  const overMs = usedMs - a.limitSec * 1000;
  const r = a.result;

  return (
    <>
      {header}
      {!study && (
        <div className="card mb-4 flex flex-wrap items-center gap-x-6 gap-y-2" data-testid="drill-summary">
          <div>
            <p className="text-xs text-muted">Time used</p>
            <p className="font-semibold">
              {formatClock(usedMs).replace("+", "")}
              {timed && overMs > 0 && <span className="ml-1 text-sm text-danger">({formatClock(overMs).replace("+", "")} over)</span>}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Confidence</p>
            <p className="font-semibold">{a.confidence !== null ? CONFIDENCE_LABELS[a.confidence] : "–"}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Score</p>
            <p className="font-semibold" data-testid="drill-score">
              {a.score !== null ? `${Math.round(100 * a.score)}%` : "Rate below"}
            </p>
          </div>
          {r.criticalMiss && <p className="text-sm text-danger">A critical point was missed: capped at 50 %.</p>}
          {a.score !== null && a.confidence === 2 && a.score < 0.5 && (
            <p className="text-sm text-danger" data-testid="overconfident">
              You were sure, but scored under 50 %: this is the gap to close first.
            </p>
          )}
        </div>
      )}
      {study && (
        <p className="card mb-4 text-sm text-muted" data-testid="study-note">
          Study mode: read the reference, then come back for a timed attempt. Study attempts do not count towards readiness.
        </p>
      )}
      {prompt}

      {!study && (
        <section className="card mb-4">
          <h2 className="font-semibold">Your answer</h2>
          <p className="mt-2 text-sm whitespace-pre-wrap" data-testid="your-answer">
            {a.answer || "(blank)"}
          </p>
        </section>
      )}

      <section className="card mb-4" data-testid="model-answer">
        <h2 className="font-semibold">Reference answer</h2>
        <Markdown className="mt-2 text-sm">{d.modelAnswer}</Markdown>
      </section>

      <section className="card mb-4">
        <h2 className="font-semibold">What a strong answer covers</h2>
        <ul className="mt-2 list-disc pl-5 text-sm">
          {d.rubric.map((x) => (
            <li key={x.id}>
              {x.critical && <strong>Critical: </strong>}
              {x.label}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 font-semibold">Common pitfalls</h3>
        <ul className="mt-1 list-disc pl-5 text-sm text-muted">
          {d.pitfalls.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <section className="mb-4 flex flex-col gap-3" data-testid="follow-up-review">
        <h2 className="font-semibold">{study ? "Follow-ups an interviewer may ask" : "Follow-ups"}</h2>
        {a.followUps.map((f) => (
          <div key={f.id} className="card text-sm">
            <p className="font-medium">{f.question}</p>
            {!study && <p className="mt-2 whitespace-pre-wrap text-muted">{a.followUpAnswers[f.id]?.trim() || "(blank)"}</p>}
            <p className="mt-3 text-xs font-semibold tracking-wide text-muted uppercase">Key points</p>
            <ul className="mt-1 list-disc pl-5">
              {f.keyPoints.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {!study && (
        <>
          <h2 className="mb-2 text-lg font-semibold">Score yourself</h2>
          <p className="mb-3 text-sm text-muted">
            Rate what you actually wrote, not what you meant. A follow-up you could not answer is a 0.
          </p>
          <div className="card mb-6">
            <DrillSelfScore
              id={a.id}
              rubric={d.rubric.map((x) => ({ id: x.id, label: x.label, critical: x.critical }))}
              followUps={a.followUps.map((f) => ({ id: f.id, label: f.question }))}
              initialSelf={a.selfScores}
              initialFollowUps={a.followUpScores}
            />
          </div>
        </>
      )}

      <section className="card mb-6 text-sm">
        <h2 className="font-semibold">Learn it properly</h2>
        <ul className="mt-2 flex flex-col gap-1">
          {d.lessons.map((l) => (
            <li key={l}>
              <Link href={`/lessons/${l}`} className="text-accent underline">
                {titles.get(l) ?? l}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
