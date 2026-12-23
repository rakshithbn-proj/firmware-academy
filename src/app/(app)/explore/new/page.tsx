import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SourceExcerpt } from "@/components/source-excerpt";
import { PageHeader } from "@/components/ui";
import { aiMode } from "@/lib/env";
import { GitHubError, getSourceFile } from "@/lib/github/client";
import {
  clampRange,
  type Excerpt,
  excerptLabel,
  excerptsProblem,
  formatExcerpt,
  githubBlobUrl,
  MAX_EXCERPT_LINES,
  MAX_LESSON_EXCERPTS,
  newLessonHref,
  OwnerRepo,
  parseExcerpts,
  RepoPath,
  Sha,
  splitLines,
} from "@/lib/github/source";
import { AiLessonForm, ManualLessonForm } from "./forms";

export const metadata: Metadata = { title: "New source lesson" };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

function Problem({ message, back }: { message: string; back: { href: string; label: string } }) {
  return (
    <>
      <PageHeader title="New source lesson" back={back} />
      <p role="alert" className="card text-sm text-danger">
        {message}
      </p>
    </>
  );
}

export default async function NewSourceLessonPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const [owner, repo, sha, path] = [one(sp.owner), one(sp.repo), one(sp.sha), one(sp.path)];
  if (!OwnerRepo.safeParse(owner).success || !OwnerRepo.safeParse(repo).success || !Sha.safeParse(sha).success) notFound();
  if (!path || !RepoPath.safeParse(path).success) notFound();
  const at = { owner, repo, sha };
  const back = { href: `/explore/${owner}/${repo}?${new URLSearchParams({ sha, path })}`, label: path.split("/").pop()! };

  // Lines chosen in other files so far, then the current selection.
  const earlier = parseExcerpts(sp.x);
  const shown: { ref: Excerpt; lines: string[] }[] = [];
  try {
    const current = splitLines((await getSourceFile(owner, repo, sha, path)).content);
    const range = clampRange(current.length, Number(one(sp.start)), Number(one(sp.end)));
    if (!range || range.end - range.start + 1 > MAX_EXCERPT_LINES)
      throw new GitHubError(`Select between 1 and ${MAX_EXCERPT_LINES} lines inside the file.`, 400);
    const cur: Excerpt = { path, startLine: range.start, endLine: range.end };
    for (const e of [...earlier.filter((x) => formatExcerpt(x) !== formatExcerpt(cur)), cur]) {
      const all = e === cur ? current : splitLines((await getSourceFile(owner, repo, sha, e.path)).content);
      if (e.endLine > all.length) throw new GitHubError(`${excerptLabel(e)} is outside the file.`, 400);
      shown.push({ ref: e, lines: all.slice(e.startLine - 1, e.endLine) });
    }
  } catch (err) {
    if (!(err instanceof GitHubError)) throw err;
    return <Problem back={back} message={err.message} />;
  }
  const refs = shown.map((s) => s.ref);
  const problem = excerptsProblem(refs);
  const fields = { owner, repo, sha, excerpts: JSON.stringify(refs) };
  const addMore = new URLSearchParams({ sha });
  for (const r of refs) addMore.append("x", formatExcerpt(r));
  const mode = aiMode();
  const defaultTitle =
    refs.length === 1
      ? `${path.split("/").pop()} lines ${refs[0].startLine}–${refs[0].endLine}`
      : [...new Set(refs.map((r) => r.path.split("/").pop()))].join(" and ");
  return (
    <>
      <PageHeader title="New source lesson" subtitle={`${owner}/${repo} @ ${sha.slice(0, 7)}`} back={back} />
      <ol className="flex flex-col gap-4">
        {shown.map(({ ref: r, lines }) => (
          <li key={formatExcerpt(r)} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <a
                href={githubBlobUrl(owner, repo, sha, r.path, r.startLine, r.endLine)}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 break-all text-accent underline"
              >
                {excerptLabel(r)}
              </a>
              {refs.length > 1 && (
                <Link
                  href={newLessonHref(at, refs.filter((x) => x !== r))}
                  className="btn-ghost shrink-0 text-xs"
                  aria-label={`Remove ${excerptLabel(r)}`}
                  data-testid="remove-excerpt"
                >
                  Remove
                </Link>
              )}
            </div>
            <SourceExcerpt lines={lines} start={r.startLine} testId="excerpt" />
          </li>
        ))}
      </ol>
      {refs.length < MAX_LESSON_EXCERPTS && (
        <Link href={`/explore/${owner}/${repo}?${addMore}`} className="btn-secondary mt-4 w-full" data-testid="add-excerpt">
          Add lines from another file
        </Link>
      )}
      {problem ? (
        <p role="alert" className="card mt-5 text-sm text-danger" data-testid="excerpts-problem">
          {problem} Remove one or select fewer lines.
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-4">
          <section className="card">
            <h2 className="mb-2 font-semibold">AI explanation</h2>
            {mode === "off" ? (
              <p className="text-sm text-muted" data-testid="explain-ai-off">
                AI is unavailable on this server (no API key). Write your own walkthrough below; the citation to these exact lines is kept.
              </p>
            ) : (
              <AiLessonForm fields={fields} mock={mode === "mock"} />
            )}
          </section>
          <section className="card">
            <h2 className="mb-2 font-semibold">Write it yourself</h2>
            <ManualLessonForm key={defaultTitle} fields={fields} defaultTitle={defaultTitle} />
          </section>
        </div>
      )}
    </>
  );
}
