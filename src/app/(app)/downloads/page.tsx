import type { Metadata } from "next";
import { DownloadTrackButton } from "@/components/download-track";
import { OfflineLibrary } from "@/components/offline-library";
import { PageHeader } from "@/components/ui";
import { offlinePages } from "@/lib/db/queries/curriculum";

export const metadata: Metadata = { title: "Offline downloads" };

export default async function DownloadsPage() {
  const tracks = await offlinePages();
  return (
    <>
      <PageHeader
        title="Offline downloads"
        subtitle="Save a track's written lessons to this device so you can read them without a connection. Pages you open are also kept automatically."
        back={{ href: "/more", label: "More" }}
      />
      <ul className="mb-8 flex flex-col gap-3">
        {tracks.map((t) => (
          <li key={t.slug} className="card flex flex-col gap-2">
            <div>
              <h2 className="font-semibold">{t.title}</h2>
              <p className="text-sm text-muted">
                {t.written} written lesson{t.written === 1 ? "" : "s"} of {t.total}
              </p>
            </div>
            <DownloadTrackButton slug={t.slug} title={t.title} pages={t.pages} />
          </li>
        ))}
      </ul>
      <h2 className="mb-2 text-lg font-semibold">On this device</h2>
      <OfflineLibrary emptyText="Nothing downloaded yet." />
      <p className="mt-4 text-xs text-muted">
        Quizzes, notes, the tutor and code runs need a connection. Downloads are deleted when you sign out because the pages include
        your notes.
      </p>
    </>
  );
}
