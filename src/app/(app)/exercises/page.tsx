import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { listExercises, runnerConfigured } from "@/lib/db/queries/exercises";

export const metadata: Metadata = { title: "Coding exercises" };

export default async function ExercisesPage() {
  const rows = await listExercises();
  const solved = rows.filter((r) => r.solved).length;
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const key = r.lessonTitle ?? "General";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return (
    <>
      <PageHeader
        title="Coding exercises"
        subtitle={`${solved}/${rows.length} solved · C11 and C++20, compiled with gcc and run against tests`}
        back={{ href: "/practice", label: "Practice" }}
      />
      {!runnerConfigured() && (
        <p className="mb-4 rounded-xl bg-surface-2 p-3 text-sm text-muted" data-testid="runner-off">
          The isolated code runner isn&apos;t configured on this server, so tests can&apos;t be executed. You can still write code, read the
          test harness, use hints and compare with the reference solution.
        </p>
      )}
      <p className="mb-4 hidden text-sm text-muted lg:block">Tip: Tab indents in the editor; Ctrl/⌘+Enter runs the tests.</p>
      <div className="flex flex-col gap-5">
        {[...groups.entries()].map(([lesson, items]) => (
          <section key={lesson}>
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
              {items[0].trackTitle ? `${items[0].trackTitle} · ` : ""}
              {lesson}
            </h2>
            <ul className="card divide-y divide-border p-0">
              {items.map((e) => (
                <li key={e.slug}>
                  <Link href={`/exercises/${e.slug}`} className="flex min-h-16 items-center gap-3 px-4 py-3" data-testid="exercise-link">
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full ${e.solved ? "bg-accent text-white dark:text-bg" : "text-muted"}`}
                    >
                      <Icon name={e.solved ? "check" : "code"} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{e.title}</span>
                      <span className="block text-xs text-muted">
                        {e.language === "cpp" ? "C++ · " : ""}
                        {e.difficulty === "stretch" ? "Stretch" : "Core"}
                        {e.attempts ? ` · ${e.attempts} run${e.attempts === 1 ? "" : "s"}` : ""}
                      </span>
                    </span>
                    <Icon name="arrowRight" className="size-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
