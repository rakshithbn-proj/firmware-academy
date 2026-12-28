import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader, ProgressBar } from "@/components/ui";
import { listTracks } from "@/lib/db/queries/curriculum";

export const metadata: Metadata = { title: "Learn" };

export default async function TracksPage() {
  const tracks = await listTracks();
  return (
    <>
      <PageHeader
        title="Learn"
        subtitle={`${tracks.length} tracks, from embedded C to senior interviews`}
        action={
          <div className="flex shrink-0 gap-1">
            <Link href="/search" className="btn-ghost text-sm" aria-label="Search lessons" data-testid="search-link">
              <Icon name="search" className="size-5" />
            </Link>
            <Link href="/coverage" className="btn-ghost text-sm" data-testid="coverage-link">
              Coverage
            </Link>
          </div>
        }
      />
      <ul className="flex flex-col gap-3">
        {tracks.map((t) => (
          <li key={t.id}>
            <Link href={`/tracks/${t.slug}`} className="card flex gap-3 transition-transform active:scale-[0.99]">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name={t.icon} className="size-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t.title}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted">{t.description}</p>
                <div className="mt-3 flex items-center gap-3">
                  <ProgressBar value={t.completedLessons} max={t.totalLessons} label={`${t.title} progress`} />
                  <span className="shrink-0 text-xs text-muted">
                    {t.completedLessons}/{t.totalLessons}
                  </span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
