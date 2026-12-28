import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/ui";
import { getExercise, parseCodeReview, runnerConfigured } from "@/lib/db/queries/exercises";
import { aiMode } from "@/lib/env";
import { reviewSubmissionAction } from "./actions";
import { Workspace } from "./workspace";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ex = await getExercise((await params).slug);
  return { title: ex?.title ?? "Exercise" };
}

export default async function ExercisePage({ params }: Props) {
  const ex = await getExercise((await params).slug);
  if (!ex) notFound();
  const solved = ex.recent.some((s) => s.status === "passed");
  const latest = ex.recent[0];
  const review = latest ? parseCodeReview(latest.aiReview) : null;
  const mode = aiMode();
  return (
    <>
      <PageHeader
        title={ex.title}
        back={{ href: "/exercises", label: "All exercises" }}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{ex.difficulty === "stretch" ? "Stretch" : "Core"}</span>
            <span aria-hidden>·</span>
            <span>{ex.language === "cpp" ? "C++20" : "C11"}</span>
            {ex.lessonSlug && (
              <>
                <span aria-hidden>·</span>
                <Link href={`/lessons/${ex.lessonSlug}`} className="inline-flex min-h-11 items-center underline">
                  {ex.lessonTitle}
                </Link>
              </>
            )}
            {solved && <span className="chip-accent">Solved</span>}
          </span>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="card self-start" aria-label="Task">
          <Markdown className="text-sm">{ex.promptMd}</Markdown>
          <details className="mt-4">
            <summary className="-my-3 cursor-pointer py-3 text-sm font-semibold">Test harness</summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-[var(--code-bg)] p-3 text-xs text-[var(--code-text)]">
              <code>{ex.tests}</code>
            </pre>
          </details>
        </section>
        <Workspace
          slug={ex.slug}
          fileName={ex.language === "cpp" ? "solution.hpp" : "solution.c"}
          starter={ex.starter}
          initialCode={ex.draft ?? ex.starter}
          solution={ex.solution}
          hints={ex.hints}
          runnerReady={runnerConfigured()}
          recent={ex.recent.map((s) => ({ id: s.id, status: s.status, passed: s.passed, total: s.total, at: s.createdAt.toISOString() }))}
        />
      </div>
      {latest && (
        <section className="card mt-4 flex flex-col gap-3" data-testid="code-review">
          <h2 className="font-semibold">Code review of your latest run</h2>
          <p className="text-xs text-muted">
            Run from {latest.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC: {latest.status.replace("_", " ")} ({latest.passed}
            /{latest.total} tests).
          </p>
          {review ? (
            <>
              <p className="text-xs text-muted">AI-written: check each point against your code and the test output.</p>
              <p className="text-sm" data-testid="code-review-summary">
                {review.summary}
              </p>
              {review.issues.length > 0 && (
                <ul className="flex flex-col gap-2 text-sm">
                  {review.issues.map((i, n) => (
                    <li key={n} data-testid="code-review-issue">
                      <span className="chip mr-2">{i.severity}</span>
                      {i.line !== null && <span className="mr-1 font-mono text-xs">L{i.line}</span>}
                      {i.comment}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-sm">
                <span className="font-medium">Next: </span>
                {review.nextStep}
              </p>
            </>
          ) : mode === "off" ? (
            <p className="text-sm text-muted" data-testid="code-review-off">
              AI review is unavailable on this server (no API key). The tests, hints and reference solution still work.
            </p>
          ) : (
            <ActionButton
              action={reviewSubmissionAction}
              fields={{ slug: ex.slug, submission: String(latest.id) }}
              label={`Review this code${mode === "mock" ? " (mock)" : ""}`}
              pendingLabel="Reviewing…"
              testId="request-code-review"
            />
          )}
        </section>
      )}
    </>
  );
}
