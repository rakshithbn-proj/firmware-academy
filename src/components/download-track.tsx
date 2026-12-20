"use client";

import { useEffect, useState } from "react";
import { type DownloadedPage, downloadTrack, offlineSupported, readIndex, removeTrack } from "@/lib/offline";
import { Icon } from "./icons";

/** Download (or update / remove) a track's written lessons for offline reading. */
export function DownloadTrackButton({ slug, title, pages }: { slug: string; title: string; pages: DownloadedPage[] }) {
  const [supported, setSupported] = useState(true);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // Browser-only state (Cache API, localStorage) is read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(offlineSupported());
    setSavedAt(readIndex()[slug]?.savedAt ?? null);
  }, [slug]);

  if (pages.length === 0) return <p className="text-sm text-muted">No written lessons to download yet.</p>;
  if (!supported) return <p className="text-sm text-muted">This browser can&apos;t store pages offline.</p>;

  async function download() {
    setError("");
    try {
      const entry = await downloadTrack({ slug, title, pages }, (done, total) => setProgress({ done, total }));
      setSavedAt(entry.savedAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed.");
    } finally {
      setProgress(null);
    }
  }

  async function remove() {
    await removeTrack(slug);
    setSavedAt(null);
  }

  return (
    <div className="flex flex-col gap-2" data-testid={`download-${slug}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" onClick={download} disabled={progress !== null} data-testid="download-track">
          <Icon name="download" className={`size-4 ${progress ? "animate-pulse" : ""}`} />
          {progress ? `Downloading ${progress.done}/${progress.total}…` : savedAt ? "Update download" : `Download ${pages.length} pages`}
        </button>
        {savedAt && !progress && (
          <button type="button" className="btn-ghost text-sm text-danger" onClick={remove} data-testid="remove-download">
            Remove
          </button>
        )}
      </div>
      {savedAt && (
        <p className="text-xs text-muted" data-testid="download-status">
          Available offline · saved {new Date(savedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
