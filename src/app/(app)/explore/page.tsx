import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { listSavedRepos } from "@/lib/db/queries/repos";
import { listSourceLessons } from "@/lib/db/queries/sources";
import { removeRepoAction } from "./actions";
import { curatedRepos } from "@/lib/github/source";
import { OpenRepoForm } from "./open-repo-form";

export const metadata: Metadata = { title: "Source explorer" };

export default async function ExplorePage() {
  const [lessons, saved] = await Promise.all([listSourceLessons(), listSavedRepos()]);
  return (
    <>
      <PageHeader
        title="Source explorer"
        subtitle="Read real embedded code on GitHub, pinned to an exact commit, and turn any range of lines into a lesson with verifiable citations."
        back={{ href: "/more", label: "More" }}
      />
      <div className="card mb-6">
        <OpenRepoForm />
      </div>

      {saved.length > 0 && (
        <>
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Your repositories</h2>
          <ul className="mb-8 flex flex-col gap-3" data-testid="saved-repos">
            {saved.map((r) => (
              <li key={r.id} className="card flex flex-col gap-1" data-testid="saved-repo">
                <Link
                  href={`/explore/${r.owner}/${r.repo}?${new URLSearchParams({ sha: r.sha, ref: r.ref })}`}
                  className="flex items-center gap-2 font-semibold"
                >
                  <Icon name="github" className="size-4" />
                  {r.owner}/{r.repo}
                </Link>
                <p className="text-xs text-muted">
                  {r.fileCount.toLocaleString("en")} files at <code>{r.sha.slice(0, 12)}</code> ({r.ref}) · indexed{" "}
                  {r.indexedAt.toISOString().slice(0, 10)}
                </p>
                {(r.readmeExcerpt ?? r.description) && (
                  <p className="line-clamp-3 text-sm text-muted">{r.readmeExcerpt ?? r.description}</p>
                )}
                <form action={removeRepoAction} className="self-end">
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className="btn-ghost min-h-11 text-xs" data-testid="remove-repo">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recommended code bases</h2>
      <ul className="mb-8 flex flex-col gap-3">
        {curatedRepos.map((r) => (
          <li key={`${r.owner}/${r.repo}`} className="card" data-testid="curated-repo">
            <Link href={`/explore/${r.owner}/${r.repo}`} className="flex items-center gap-2 font-semibold">
              <Icon name="github" className="size-4" />
              {r.owner}/{r.repo}
            </Link>
            <p className="mt-1 text-sm text-muted">{r.why}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {r.start.map((s) => (
                <li key={s.path}>
                  <Link href={`/explore/${r.owner}/${r.repo}?path=${encodeURIComponent(s.path)}`} className="chip">
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Your source lessons</h2>
      {lessons.length === 0 ? (
        <p className="text-sm text-muted">None yet. Open a file, select lines and create one.</p>
      ) : (
        <ul className="card divide-y divide-border p-0" data-testid="source-lessons">
          {lessons.map((l) => (
            <li key={l.id}>
              <Link href={`/explore/lessons/${l.id}`} className="flex min-h-14 flex-col justify-center px-4 py-3">
                <span className="font-medium">{l.title}</span>
                <span className="truncate text-xs text-muted">
                  {l.owner}/{l.repo} · {l.path} L{l.startLine}–{l.endLine}
                  {l.moreExcerpts.length > 0 && ` + ${l.moreExcerpts.length} more excerpt${l.moreExcerpts.length === 1 ? "" : "s"}`} · {l.origin === "ai" ? "AI explanation" : "your notes"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
