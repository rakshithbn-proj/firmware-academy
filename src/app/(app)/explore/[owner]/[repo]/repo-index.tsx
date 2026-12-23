import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import type { savedRepos } from "@/lib/db/schema";
import { saveRepoAction } from "../../actions";

type Saved = typeof savedRepos.$inferSelect;

/**
 * The registry card on a repository's root (PW-22): save and index it, or, once saved, find files by
 * name in the index and see the README's opening prose.
 */
export function RepoIndex({
  owner,
  repo,
  sha,
  gitRef: ref,
  saved,
  find,
  matches,
  hidden,
  collecting,
  link,
}: {
  owner: string;
  repo: string;
  sha: string;
  /** Branch or tag name (not `ref`, which React reserves). */
  gitRef: string;
  saved: Saved | null;
  find: string;
  matches: string[] | null;
  /** Query parameters the search form must keep. */
  hidden: [string, string][];
  /** While choosing lines for a lesson, hide the buttons that would leave this commit and lose them. */
  collecting: boolean;
  link: (path: string) => string;
}) {
  const fields = { owner, repo, sha, ref };
  if (!saved) {
    if (collecting) return null;
    return (
      <section className="card mb-4 flex flex-col gap-2" data-testid="repo-index">
        <p className="text-sm text-muted">Save this repository to index every file path at this commit and find files by name.</p>
        <ActionButton
          action={saveRepoAction}
          fields={fields}
          label="Save and index"
          pendingLabel="Indexing…"
          icon="download"
          testId="save-repo"
        />
      </section>
    );
  }
  const here = saved.sha === sha;
  return (
    <section className="card mb-4 flex flex-col gap-3" data-testid="repo-index">
      <p className="text-sm" data-testid="repo-index-status">
        Saved · {saved.fileCount.toLocaleString("en")} files indexed at <code className="text-xs">{saved.sha.slice(0, 12)}</code>
        {saved.truncated && " (GitHub returned a partial tree: some files are missing from the index)"}
      </p>
      {!here && (
        <p className="text-sm text-warn" data-testid="repo-index-other-sha">
          The index is for another commit.{" "}
          <Link className="underline" href={`/explore/${owner}/${repo}?${new URLSearchParams({ sha: saved.sha, ref: saved.ref })}`}>
            Open the indexed commit
          </Link>
          .
        </p>
      )}
      {saved.readmeExcerpt && (
        <blockquote className="border-l-2 border-border pl-3 text-sm whitespace-pre-line text-muted" data-testid="readme-excerpt">
          {saved.readmeExcerpt}
        </blockquote>
      )}
      {here && (
        <form method="get" className="flex gap-2" role="search">
          {hidden.map(([k, v], i) => (
            <input key={i} type="hidden" name={k} value={v} />
          ))}
          <label htmlFor="find" className="sr-only">
            Find a file
          </label>
          <input
            id="find"
            name="find"
            className="input flex-1"
            defaultValue={find}
            placeholder="Find a file, e.g. uart.c"
            data-testid="find-file"
          />
          <button type="submit" className="btn-secondary" data-testid="find-submit">
            Find
          </button>
        </form>
      )}
      {matches && (
        <ul className="flex flex-col text-sm" data-testid="find-results">
          {matches.length === 0 && <li className="text-muted">No file names match.</li>}
          {matches.map((p) => (
            <li key={p}>
              <Link href={link(p)} className="flex min-h-11 items-center font-mono text-xs break-all text-accent" data-testid="find-hit">
                {p}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!collecting && (
        <ActionButton
          action={saveRepoAction}
          fields={{ ...fields, latest: "1" }}
          label={`Re-index at the latest ${saved.ref.length === 40 ? "commit" : saved.ref}`}
          pendingLabel="Indexing…"
          testId="reindex-repo"
        />
      )}
    </section>
  );
}
