import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { searchCorpus } from "@/lib/db/queries/lessons";
import { SEARCH_QUERY_MAX, parseSearchQuery, searchSections } from "@/lib/learning/search";

export const metadata: Metadata = { title: "Search" };

const RESULT_LIMIT = 25;

// Local BM25 over every lesson section (src/lib/learning/search.ts): no AI call, works with the
// tutor off. Excerpts are rendered as plain text, never as HTML.
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const q = parseSearchQuery((await searchParams).q);
  const corpus = q ? await searchCorpus() : [];
  const hits = q ? searchSections(corpus, q, RESULT_LIMIT) : [];
  const aiWritten = new Set(corpus.filter((d) => d.contentSource === "ai").map((d) => d.lessonSlug));

  return (
    <>
      <PageHeader title="Search" subtitle="Find a section in any lesson. Runs on the server, no AI." />
      <form role="search" action="/search" method="get" className="mb-5 flex gap-2">
        <label htmlFor="search-q" className="sr-only">
          Search lessons
        </label>
        <input
          id="search-q"
          name="q"
          type="search"
          defaultValue={q}
          maxLength={SEARCH_QUERY_MAX}
          placeholder="e.g. DMA cache coherency"
          autoComplete="off"
          enterKeyHint="search"
          className="input min-h-11 min-w-0 flex-1"
          data-testid="search-input"
        />
        <button type="submit" className="btn-primary min-h-11 shrink-0" data-testid="search-submit">
          <Icon name="search" className="size-5" />
          <span className="sr-only sm:not-sr-only">Search</span>
        </button>
      </form>

      {!q ? (
        <EmptyState icon="search" title="Search every lesson">
          Try a peripheral, a kernel API or an interview topic, like &ldquo;priority inversion&rdquo;.
        </EmptyState>
      ) : hits.length === 0 ? (
        <div data-testid="search-empty">
          <EmptyState icon="search" title={`No sections match \u201c${q}\u201d`}>
            Check the spelling or use fewer, more specific words.
          </EmptyState>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted" data-testid="search-count" aria-live="polite">
            {hits.length === RESULT_LIMIT ? `Top ${RESULT_LIMIT}` : hits.length} section{hits.length === 1 ? "" : "s"} for &ldquo;{q}&rdquo;
          </p>
          <ul className="flex flex-col gap-3" data-testid="search-results">
            {hits.map((h) => (
              <li key={`${h.lessonSlug}#${h.anchor}`}>
                <Link
                  href={h.anchor ? `/lessons/${h.lessonSlug}#${h.anchor}` : `/lessons/${h.lessonSlug}`}
                  className="card block"
                  data-testid="search-hit"
                >
                  <span className="block text-xs font-medium text-muted">
                    {h.lessonTitle}
                    {aiWritten.has(h.lessonSlug) && (
                      <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase">AI-written</span>
                    )}
                  </span>
                  <span className="mt-0.5 block font-semibold">{h.heading || h.lessonTitle}</span>
                  {h.excerpt && <span className="mt-1 line-clamp-3 block text-sm text-muted">{h.excerpt}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
