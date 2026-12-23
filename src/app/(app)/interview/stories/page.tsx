import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { listStories, practiceHistory } from "@/lib/db/queries/stories";
import { competencyTitle, coverage, isTellable, MAX_POINTS, SCOPE_TITLES, spokenSeconds } from "@/lib/learning/stories";
import { createStoryAction, practiseAction } from "./actions";

export const metadata: Metadata = { title: "Story bank" };

export default async function StoriesPage() {
  const [stories, history] = await Promise.all([listStories(), practiceHistory()]);
  const cover = coverage(stories);
  const covered = cover.filter((c) => c.stories > 0).length;

  return (
    <>
      <PageHeader
        title="Story bank"
        subtitle="Your own true stories for behavioural rounds"
        back={{ href: "/interview", label: "Interview readiness" }}
      />
      <p className="mb-4 text-sm text-muted">
        Aim for 8 to 10 stories that together cover every competency. They stay in your database and are never sent to the AI. Leave out
        anything confidential.{" "}
        <Link href="/lessons/senior-behavioural-interviews" className="text-accent underline">
          How to build a story
        </Link>
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <form action={createStoryAction}>
          <button type="submit" className="btn-primary w-full" data-testid="new-story">
            New story
          </button>
        </form>
        <form action={practiseAction}>
          <button type="submit" className="btn-secondary w-full" data-testid="practise-any">
            Random question
          </button>
        </form>
      </div>

      <section className="mb-6" data-testid="story-list">
        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Stories</h2>
        {stories.length === 0 ? (
          <p className="text-sm text-muted">No stories yet. Start with the hardest bug you ever tracked down.</p>
        ) : (
          <ul className="card divide-y divide-border p-0">
            {stories.map((s) => (
              <li key={s.id}>
                <Link href={`/interview/stories/${s.id}`} className="flex min-h-14 flex-col justify-center gap-1 px-4 py-3">
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate font-medium">{s.title.trim() || "Untitled story"}</span>
                    <span className="chip shrink-0">{isTellable(s) ? `${Math.max(1, Math.round(spokenSeconds(s) / 60))} min` : "Draft"}</span>
                  </span>
                  <span className="text-xs text-muted">
                    {SCOPE_TITLES[s.scope]}
                    {s.competencies.length > 0 && ` · ${s.competencies.map(competencyTitle).join(", ")}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
          Competencies <span data-testid="stories-covered">{`${covered}/${cover.length}`}</span> covered
        </h2>
        <ul className="card divide-y divide-border p-0">
          {cover.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2" data-testid={`competency-${c.id}`}>
              <span className="min-w-0">
                <span className="block font-medium">{c.title}</span>
                <span className="text-xs text-muted">
                  {c.stories === 0 ? "No finished story" : `${c.stories} ${c.stories === 1 ? "story" : "stories"} · ${c.crossTeam} across teams`}
                </span>
              </span>
              <form action={c.stories === 0 ? createStoryAction : practiseAction}>
                <input type="hidden" name="competency" value={c.id} />
                <button type="submit" className="btn-ghost min-h-11 text-sm" aria-label={`${c.stories === 0 ? "Write a story for" : "Practise"} ${c.title}`}>
                  {c.stories === 0 ? "Write" : "Practise"}
                </button>
              </form>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">For a staff-level loop, at least half of your stories should reach across teams.</p>
      </section>

      {history.length > 0 && (
        <section className="mb-6" data-testid="story-history">
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recent practice</h2>
          <ul className="card divide-y divide-border p-0 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block">{h.question}</span>
                  <span className="text-xs text-muted">
                    {h.story?.trim() || "No written story"} · {Math.floor(h.seconds / 60)}:{String(h.seconds % 60).padStart(2, "0")}
                  </span>
                </span>
                <span className="chip shrink-0">
                  {h.points}/{MAX_POINTS}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
