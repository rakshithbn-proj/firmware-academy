import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { coverageRows } from "@/lib/db/queries/curriculum";
import { computeCoverage, type CoverageInput, type CoverageStatus } from "@/lib/learning/coverage";

export const metadata: Metadata = { title: "Curriculum coverage" };

const LABEL: Record<CoverageStatus, string> = { complete: "Complete", partial: "Partial", planned: "Planned" };
const STYLE: Record<CoverageStatus, string> = {
  complete: "bg-accent-soft text-accent",
  partial: "bg-warn/15 text-warn",
  planned: "bg-surface-2 text-muted",
};

function Pill({ status }: { status: CoverageStatus }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STYLE[status]}`}>{LABEL[status]}</span>;
}

export default async function CoveragePage() {
  const rows = await coverageRows();
  const aiWritten = new Set(rows.filter((r) => r.contentSource === "ai").map((r) => r.lessonSlug));
  const input: CoverageInput[] = [];
  for (const r of rows) {
    let t = input.find((x) => x.slug === r.trackSlug);
    if (!t) input.push((t = { slug: r.trackSlug, title: r.trackTitle, modules: [] }));
    let m = t.modules.find((x) => x.slug === r.moduleSlug);
    if (!m) t.modules.push((m = { slug: r.moduleSlug, title: r.moduleTitle, lessons: [] }));
    m.lessons.push({ slug: r.lessonSlug, title: r.lessonTitle, written: r.contentSource === "seed", hasCheck: r.hasCheck, exercises: r.exercises });
  }
  const tracks = computeCoverage(input);
  const all = tracks.flatMap((t) => t.modules.flatMap((m) => m.lessons));
  const n = (s: CoverageStatus) => all.filter((l) => l.status === s).length;

  return (
    <>
      <PageHeader
        title="Curriculum coverage"
        subtitle="What is hand-written and checked, versus outlined only."
        back={{ href: "/tracks", label: "Learn" }}
      />
      <div className="card mb-4 text-sm" data-testid="coverage-summary">
        <p>
          <strong>{all.length}</strong> lessons: <strong>{n("complete")}</strong> complete, <strong>{n("partial")}</strong> partial,{" "}
          <strong>{n("planned")}</strong> planned.
        </p>
        <p className="mt-2 text-muted">
          <em>Complete</em> = hand-written lesson + hand-written lesson check. <em>Planned</em> = outline only; with an API key the tutor can
          write the body on demand, labelled AI-written ({aiWritten.size} so far) and not counted as complete.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {tracks.map((t) => (
          <details key={t.slug} className="card p-0" data-testid="coverage-track">
            <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1 font-semibold">{t.title}</span>
              <span className="text-xs text-muted">
                {t.complete}/{t.total}
              </span>
              <Pill status={t.status} />
            </summary>
            <div className="border-t border-border px-4 py-3">
              {t.modules.map((m) => (
                <div key={m.slug} className="mb-3 last:mb-0">
                  <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
                    <span className="flex-1">{m.title}</span>
                    <Pill status={m.status} />
                  </p>
                  <ul className="flex flex-col">
                    {m.lessons.map((l) => (
                      <li key={l.slug}>
                        <Link href={`/lessons/${l.slug}`} className="flex min-h-10 items-center gap-2 text-sm">
                          <span className="min-w-0 flex-1">{l.title}</span>
                          {l.exercises > 0 && <span className="text-[11px] text-muted">{l.exercises} ex</span>}
                          {aiWritten.has(l.slug) && <span className="text-[11px] text-muted">AI-written</span>}
                          <Pill status={l.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
