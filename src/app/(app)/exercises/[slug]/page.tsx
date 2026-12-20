import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/ui";
import { getExercise, runnerConfigured } from "@/lib/db/queries/exercises";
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
  return (
    <>
      <PageHeader
        title={ex.title}
        back={{ href: "/exercises", label: "All exercises" }}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{ex.difficulty === "stretch" ? "Stretch" : "Core"}</span>
            {ex.lessonSlug && (
              <>
                <span aria-hidden>·</span>
                <Link href={`/lessons/${ex.lessonSlug}`} className="underline">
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
            <summary className="cursor-pointer text-sm font-semibold">Test harness</summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-[var(--code-bg)] p-3 text-xs text-[var(--code-text)]">
              <code>{ex.tests}</code>
            </pre>
          </details>
        </section>
        <Workspace
          slug={ex.slug}
          starter={ex.starter}
          initialCode={ex.draft ?? ex.starter}
          solution={ex.solution}
          hints={ex.hints}
          runnerReady={runnerConfigured()}
          recent={ex.recent.map((s) => ({ id: s.id, status: s.status, passed: s.passed, total: s.total, at: s.createdAt.toISOString() }))}
        />
      </div>
    </>
  );
}
