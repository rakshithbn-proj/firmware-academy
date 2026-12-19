import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SourceExcerpt } from "@/components/source-excerpt";
import { PageHeader } from "@/components/ui";
import { aiMode } from "@/lib/env";
import { GitHubError, getSourceFile } from "@/lib/github/client";
import { clampRange, githubBlobUrl, MAX_EXCERPT_LINES, OwnerRepo, RepoPath, Sha, splitLines } from "@/lib/github/source";
import { AiLessonForm, ManualLessonForm } from "./forms";

export const metadata: Metadata = { title: "New source lesson" };

type Search = Promise<Record<string, string | undefined>>;

export default async function NewSourceLessonPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const { owner = "", repo = "", sha = "", path = "" } = sp;
  if (!OwnerRepo.safeParse(owner).success || !OwnerRepo.safeParse(repo).success || !Sha.safeParse(sha).success) notFound();
  if (!path || !RepoPath.safeParse(path).success) notFound();
  const back = { href: `/explore/${owner}/${repo}?${new URLSearchParams({ sha, path })}`, label: path.split("/").pop()! };

  let lines: string[];
  try {
    lines = splitLines((await getSourceFile(owner, repo, sha, path)).content);
  } catch (err) {
    if (!(err instanceof GitHubError)) throw err;
    return (
      <>
        <PageHeader title="New source lesson" back={back} />
        <p role="alert" className="card text-sm text-danger">
          {err.message}
        </p>
      </>
    );
  }
  const range = clampRange(lines.length, Number(sp.start), Number(sp.end));
  if (!range || range.end - range.start + 1 > MAX_EXCERPT_LINES) {
    return (
      <>
        <PageHeader title="New source lesson" back={back} />
        <p role="alert" className="card text-sm text-danger">
          Select between 1 and {MAX_EXCERPT_LINES} lines inside the file.
        </p>
      </>
    );
  }
  const fields = { owner, repo, sha, path, start: String(range.start), end: String(range.end) };
  const mode = aiMode();
  return (
    <>
      <PageHeader
        title="New source lesson"
        subtitle={
          <a href={githubBlobUrl(owner, repo, sha, path, range.start, range.end)} target="_blank" rel="noreferrer" className="underline">
            {owner}/{repo} · {path} L{range.start}–{range.end} @ {sha.slice(0, 7)}
          </a>
        }
        back={back}
      />
      <SourceExcerpt lines={lines.slice(range.start - 1, range.end)} start={range.start} testId="excerpt" />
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
          <ManualLessonForm fields={fields} defaultTitle={`${path.split("/").pop()} lines ${range.start}–${range.end}`} />
        </section>
      </div>
    </>
  );
}
