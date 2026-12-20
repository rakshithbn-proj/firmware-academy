"use client";

import { useEffect, useState } from "react";
import { type DownloadIndex, INDEX_EVENT, readIndex } from "@/lib/offline";

/** Lists downloaded pages from the local index. Plain <a> links so they work as full navigations offline. */
export function OfflineLibrary({ emptyText }: { emptyText: string }) {
  const [index, setIndex] = useState<DownloadIndex | null>(null);
  useEffect(() => {
    const load = () => setIndex(readIndex());
    load();
    window.addEventListener(INDEX_EVENT, load);
    return () => window.removeEventListener(INDEX_EVENT, load);
  }, []);
  if (index === null) return null;
  const tracks = Object.values(index);
  if (tracks.length === 0) return <p className="text-sm text-muted">{emptyText}</p>;
  return (
    <div className="flex w-full flex-col gap-4 text-left" data-testid="offline-library">
      {tracks.map((t) => (
        <section key={t.slug}>
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{t.title}</h2>
          <ul className="card divide-y divide-border p-0">
            {t.pages.map((p) => (
              <li key={p.url}>
                <a href={p.url} className="flex min-h-12 items-center px-4 py-2 text-sm">
                  {p.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
