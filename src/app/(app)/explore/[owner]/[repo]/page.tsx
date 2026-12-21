import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { LicenceNote } from "@/components/licence-note";
import { GitHubError, getSourceFile, listPath, repoLicense, resolveRepo } from "@/lib/github/client";
import { githubBlobUrl, OwnerRepo, parentPaths, RepoPath, Sha, spdxFromHeader, splitLines } from "@/lib/github/source";
import { CodeView } from "./code-view";
import { RepoIndex } from "./repo-index";
import { findRepoFiles, getSavedRepo } from "@/lib/db/queries/repos";

type Params = Promise<{ owner: string; repo: string }>;
type Search = Promise<{ sha?: string; path?: string; ref?: string; find?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { owner, repo } = await params;
  return { title: `${owner}/${repo}` };
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div role="alert" className="card text-sm" data-testid="explore-error">
      <p className="font-semibold text-danger">Couldn&apos;t load this from GitHub</p>
      <p className="mt-1 text-muted">{message}</p>
    </div>
  );
}

export default async function RepoPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { owner, repo } = await params;
  const sp = await searchParams;
  if (!OwnerRepo.safeParse(owner).success || !OwnerRepo.safeParse(repo).success) notFound();
  const path = sp.path ?? "";
  if (path && !RepoPath.safeParse(path).success) notFound();
  const base = `/explore/${owner}/${repo}`;

  // Pin to an immutable commit first so every view and citation is reproducible.
  if (!sp.sha || !Sha.safeParse(sp.sha).success) {
    let info;
    try {
      info = await resolveRepo(owner, repo, sp.ref);
    } catch (err) {
      if (!(err instanceof GitHubError)) throw err;
      return (
        <>
          <PageHeader title={`${owner}/${repo}`} back={{ href: "/explore", label: "Source explorer" }} />
          <ErrorCard message={err.message} />
        </>
      );
    }
    const q = new URLSearchParams({ sha: info.sha, ref: info.ref });
    if (path) q.set("path", path);
    redirect(`${base}?${q}`);
  }

  const sha = sp.sha;
  const ref = sp.ref && sp.ref.length <= 100 ? sp.ref : sha.slice(0, 7);
  const link = (p: string) => `${base}?${new URLSearchParams({ sha, ref, ...(p ? { path: p } : {}) })}`;
  const crumbs = (
    <nav aria-label="Path" className="mb-4 flex flex-wrap items-center gap-1 text-sm" data-testid="breadcrumbs">
      <Link href={link("")} className="font-medium text-accent">
        {repo}
      </Link>
      {parentPaths(path).map((p) => (
        <span key={p.path} className="flex items-center gap-1">
          <span className="text-muted">/</span>
          <Link href={link(p.path)} className="text-accent">
            {p.name}
          </Link>
        </span>
      ))}
      {path && (
        <>
          <span className="text-muted">/</span>
          <span className="font-medium">{path.split("/").pop()}</span>
        </>
      )}
    </nav>
  );
  const header = (
    <PageHeader
      title={`${owner}/${repo}`}
      subtitle={
        <span>
          <span className="chip mr-1">{ref}</span> pinned at <code className="text-xs">{sha.slice(0, 12)}</code>
        </span>
      }
      back={{ href: "/explore", label: "Source explorer" }}
    />
  );

  let listing;
  const licence = await repoLicense(owner, repo, sha);
  try {
    listing = await listPath(owner, repo, sha, path);
  } catch (err) {
    if (!(err instanceof GitHubError)) throw err;
    return (
      <>
        {header}
        {crumbs}
        <ErrorCard message={err.message} />
      </>
    );
  }

  if (listing.kind === "dir") {
    const saved = path ? null : await getSavedRepo(owner, repo);
    const find = typeof sp.find === "string" ? sp.find.trim().slice(0, 100) : "";
    const matches = saved && saved.sha === sha && find ? await findRepoFiles(saved.id, find) : null;
    return (
      <>
        {header}
        {crumbs}
        <LicenceNote owner={owner} repo={repo} sha={sha} licence={licence} />
        {!path && <RepoIndex owner={owner} repo={repo} sha={sha} gitRef={ref} saved={saved} find={find} matches={matches} link={link} />}
        <ul className="card divide-y divide-border p-0" data-testid="dir-listing">
          {listing.entries.map((e) => (
            <li key={e.path}>
              {e.type === "other" ? (
                <span className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm text-muted">{e.name} (submodule/link)</span>
              ) : (
                <Link href={link(e.path)} className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm">
                  <Icon name={e.type === "dir" ? "folder" : "code"} className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{e.name}</span>
                  {e.type === "file" && <span className="shrink-0 text-xs text-muted">{(e.size / 1024).toFixed(1)} KB</span>}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </>
    );
  }

  let content: string;
  try {
    content = (await getSourceFile(owner, repo, sha, path)).content;
  } catch (err) {
    if (!(err instanceof GitHubError)) throw err;
    return (
      <>
        {header}
        {crumbs}
        <ErrorCard message={err.message} />
      </>
    );
  }
  const newLessonBase = `/explore/new?${new URLSearchParams({ owner, repo, sha, path })}`;
  return (
    <>
      {header}
      {crumbs}
      <LicenceNote owner={owner} repo={repo} sha={sha} licence={licence} fileSpdx={spdxFromHeader(content)} />
      <CodeView
        lines={splitLines(content)}
        newLessonBase={newLessonBase}
        tutorBase={`/tutor/new?${new URLSearchParams({ owner, repo, sha, path })}`}
        githubUrl={githubBlobUrl(owner, repo, sha, path)}
      />
    </>
  );
}
