import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { SourceExcerpt } from "@/components/source-excerpt";
import { PageHeader } from "@/components/ui";
import { getSourceLesson } from "@/lib/db/queries/sources";
import { LicenceNote } from "@/components/licence-note";
import { GitHubError, getSourceFile, repoLicense } from "@/lib/github/client";
import { githubBlobUrl, spdxFromHeader, splitLines } from "@/lib/github/source";
import { deleteSourceLessonAction } from "../../actions";

export const metadata: Metadata = { title: "Source lesson" };

export default async function SourceLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const l = await getSourceLesson(id);
  if (!l) notFound();

  const paths = [...new Set([l.path, ...l.moreExcerpts.map((e) => e.path)])];
  const files = new Map<string, { lines: string[]; spdx: string | null }>();
  let fileError = "";
  const licence = await repoLicense(l.owner, l.repo, l.sha);
  try {
    for (const p of paths) {
      const content = (await getSourceFile(l.owner, l.repo, l.sha, p)).content;
      files.set(p, { lines: splitLines(content), spdx: spdxFromHeader(content) });
    }
  } catch (err) {
    if (!(err instanceof GitHubError)) throw err;
    fileError = err.message;
  }

  return (
    <>
      <PageHeader
        title={l.title}
        subtitle={`${l.owner}/${l.repo} · ${paths.join(", ")} · ${l.origin === "ai" ? "AI explanation of real code" : "your notes"}`}
        back={{ href: "/explore", label: "Source explorer" }}
      />
      {l.bodyMd.trim() ? (
        <article className="mb-6" data-testid="source-lesson-body">
          <Markdown>{l.bodyMd}</Markdown>
        </article>
      ) : null}

      <h2 className="mb-2 text-lg font-semibold">Citations</h2>
      <p className="mb-3 text-xs text-muted">
        Every quote below is read from GitHub at commit <code>{l.sha.slice(0, 12)}</code> and links to the exact lines.
      </p>
      {fileError && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {fileError}
        </p>
      )}
      <LicenceNote owner={l.owner} repo={l.repo} sha={l.sha} licence={licence} fileSpdx={paths.length === 1 ? files.get(l.path)?.spdx : null} />
      <ol className="flex flex-col gap-4" data-testid="citations">
        {l.citations.map((c, i) => (
          <li key={`${c.path}-${c.startLine}-${c.endLine}-${i}`} className="flex flex-col gap-2">
            <p className="text-sm">
              <a
                href={githubBlobUrl(l.owner, l.repo, l.sha, c.path, c.startLine, c.endLine)}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-accent underline"
              >
                {c.path} L{c.startLine}–{c.endLine}
              </a>
              {c.note ? <span className="text-muted"> — {c.note}</span> : null}
            </p>
            {paths.length > 1 && files.get(c.path)?.spdx && (
              <p className="text-xs text-muted">
                This file declares <code>SPDX-License-Identifier: {files.get(c.path)!.spdx}</code>.
              </p>
            )}
            {files.has(c.path) && <SourceExcerpt lines={files.get(c.path)!.lines.slice(c.startLine - 1, c.endLine)} start={c.startLine} />}
          </li>
        ))}
      </ol>

      <form action={deleteSourceLessonAction} className="mt-8">
        <input type="hidden" name="id" value={l.id} />
        <button type="submit" className="btn-ghost text-sm text-danger">
          Delete lesson
        </button>
      </form>
    </>
  );
}
