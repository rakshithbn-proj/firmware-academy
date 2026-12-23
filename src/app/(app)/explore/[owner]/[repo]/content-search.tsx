import Link from "next/link";
import { Suspense } from "react";
import { searchRepoContents } from "@/lib/db/queries/repos";
import { MIN_SEARCH_CHARS } from "@/lib/github/source";

type Repo = { id: number; owner: string; repo: string; sha: string };

/** Search inside the files of a saved repository, in the folder being viewed (PW-22). */
export function ContentSearch({
  repo,
  folder,
  query,
  hidden,
  link,
}: {
  repo: Repo;
  folder: string;
  query: string;
  /** Query parameters the form must keep. */
  hidden: [string, string][];
  link: (path: string) => string;
}) {
  const where = folder ? `${folder}/` : "this repository";
  return (
    <section className="card mb-4 flex flex-col gap-3" data-testid="content-search">
      <form method="get" className="flex flex-col gap-2" role="search" aria-label="Search inside files">
        {hidden.map(([k, v], i) => (
          <input key={i} type="hidden" name={k} value={v} />
        ))}
        <label htmlFor="grep" className="text-sm font-medium break-words">
          Search inside files in {where}
        </label>
        <div className="flex gap-2">
          <input
            id="grep"
            name="grep"
            className="input min-w-0 flex-1 font-mono"
            defaultValue={query}
            minLength={MIN_SEARCH_CHARS}
            maxLength={100}
            required
            placeholder="e.g. HAL_UART_Init"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className="btn-secondary" data-testid="grep-submit">
            Search
          </button>
        </div>
      </form>
      {query &&
        (query.length < MIN_SEARCH_CHARS ? (
          <p className="text-sm text-muted">Enter at least {MIN_SEARCH_CHARS} characters.</p>
        ) : (
          <Suspense
            key={`${folder}:${query}`}
            fallback={<p className="text-sm text-muted">Searching. The first search in a folder downloads its files.</p>}
          >
            <Results repo={repo} folder={folder} query={query} where={where} link={link} />
          </Suspense>
        ))}
    </section>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-accent/20 text-inherit">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

async function Results({
  repo,
  folder,
  query,
  where,
  link,
}: {
  repo: Repo;
  folder: string;
  query: string;
  where: string;
  link: (path: string) => string;
}) {
  const r = await searchRepoContents(repo, folder, query);
  const rest = r.total - r.searched;
  return (
    <>
      <p className="text-sm text-muted" data-testid="grep-status">
        Searched {r.searched.toLocaleString("en")} of {r.total.toLocaleString("en")} source and text files in {where}.
        {r.error ? ` ${r.error}` : rest > 0 ? " Search again to add more files, or open a subfolder to narrow it down." : ""}
      </p>
      {r.files.length === 0 ? (
        <p className="text-sm">No match{rest > 0 ? " so far" : ""}.</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="grep-results">
          {r.files.map((f) => (
            <li key={f.path}>
              <Link href={link(f.path)} prefetch={false} className="flex min-h-11 items-center font-mono text-xs break-all text-accent">
                {f.path}
              </Link>
              <ul>
                {f.hits.map((h) => (
                  <li key={h.line}>
                    <Link
                      href={`${link(f.path)}#L${h.line}`}
                      prefetch={false}
                      className="flex min-h-11 items-center gap-3 font-mono text-xs"
                      data-testid="grep-hit"
                    >
                      <span className="w-10 shrink-0 text-right text-muted tabular-nums">{h.line}</span>
                      <span className="min-w-0 truncate">
                        <Highlight text={h.text} query={query} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {f.total > f.hits.length && <p className="text-xs text-muted">and {f.total - f.hits.length} more lines in this file</p>}
            </li>
          ))}
        </ul>
      )}
      {r.more && <p className="text-xs text-muted">Only the first 50 matching files are shown.</p>}
    </>
  );
}
