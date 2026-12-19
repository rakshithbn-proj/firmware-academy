import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DownloadTrackButton } from "@/components/download-track";
import { Icon } from "@/components/icons";
import { PageHeader, ProgressBar, StatusIcon } from "@/components/ui";
import { getTrack } from "@/lib/db/queries/curriculum";
import { bestPercentByLesson, lessonIdsWithQuiz } from "@/lib/db/queries/quizzes";
import { PASS_PERCENT } from "@/lib/learning/quiz";
import { aiMode } from "@/lib/env";
import { trackOfflinePages } from "@/lib/offline";

export async function generateMetadata({ params }: { params: Promise<{ track: string }> }): Promise<Metadata> {
  const track = await getTrack((await params).track);
  return { title: track?.title ?? "Track" };
}

export default async function TrackPage({ params }: { params: Promise<{ track: string }> }) {
  const [track, best, withQuiz] = await Promise.all([getTrack((await params).track), bestPercentByLesson(), lessonIdsWithQuiz()]);
  if (!track) notFound();
  const aiOn = aiMode() !== "off";
  const all = track.modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.status === "completed").length;
  const offline = trackOfflinePages(track, all);

  return (
    <>
      <PageHeader title={track.title} subtitle={track.description} back={{ href: "/tracks", label: "All tracks" }} />
      <div className="mb-5 flex items-center gap-3">
        <ProgressBar value={done} max={all.length} label="Track progress" />
        <span className="shrink-0 text-xs text-muted">
          {done}/{all.length} done
        </span>
      </div>
      {offline.length > 0 && (
        <div className="mb-5">
          <DownloadTrackButton slug={track.slug} title={track.title} pages={offline} />
        </div>
      )}
      <div className="flex flex-col gap-6">
        {track.modules.map((m, mi) => (
          <section key={m.id}>
            <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">
              Module {mi + 1} · {m.title}
            </h2>
            <p className="mt-0.5 mb-2 text-sm text-muted">{m.summary}</p>
            <ul className="card divide-y divide-border p-0">
              {m.lessons.map((l) => (
                <li key={l.id}>
                  <Link href={`/lessons/${l.slug}`} className="flex min-h-16 items-center gap-3 px-4 py-3">
                    <StatusIcon status={l.status} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{l.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        <span>{l.estMinutes} min</span>
                        {best.has(l.id) ? (
                          <span className={best.get(l.id)! >= PASS_PERCENT ? "text-accent" : ""} data-testid="lesson-best">
                            Quiz best {best.get(l.id)}%
                          </span>
                        ) : (
                          withQuiz.has(l.id) && (
                            <span className="inline-flex items-center gap-0.5">
                              <Icon name="quiz" className="size-3" /> Lesson check
                            </span>
                          )
                        )}
                        {!l.hasContent && (
                          <span className="inline-flex items-center gap-0.5">
                            <Icon name="sparkles" className="size-3" /> {aiOn ? "Planned · AI can write it" : "Planned · outline only"}
                          </span>
                        )}
                      </p>
                    </div>
                    <Icon name="arrowRight" className="size-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
