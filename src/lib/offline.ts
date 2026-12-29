// Offline downloads, run in the browser. Pages are fetched with the session cookie and stored in
// the Cache API; the service worker serves any cached copy when the network is unavailable.
// No server-only imports: used by client components.

import { getPlayLesson } from "./play";

export const DOWNLOAD_CACHE = "fa-downloads-v1";
export const STATIC_CACHE = "fa-static-v1";
export const INDEX_KEY = "fa-downloads";
/** Window event fired whenever the download index changes. */
export const INDEX_EVENT = "fa-downloads-changed";

export type DownloadedPage = { url: string; title: string };
export type DownloadedTrack = { slug: string; title: string; pages: DownloadedPage[]; savedAt: string };
export type DownloadIndex = Record<string, DownloadedTrack>;

/** Same-origin /_next/static assets referenced by a page (scripts, styles, fonts, preloads). */
export function assetUrls(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/(?:href|src)="(\/_next\/static\/[^"?#]+)[^"]*"/g)) out.add(m[1]);
  return [...out];
}

export function readIndex(): DownloadIndex {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === "object" ? (parsed as DownloadIndex) : {};
  } catch {
    return {};
  }
}

function writeIndex(index: DownloadIndex) {
  localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  window.dispatchEvent(new Event(INDEX_EVENT));
}

export function offlineSupported(): boolean {
  return typeof window !== "undefined" && "caches" in window && "localStorage" in window;
}

/**
 * Fetch and store every page of a track. Fails on the first page that doesn't come back as a
 * real 200 page (e.g. the session expired and the server redirected to /login).
 */
export async function downloadTrack(
  track: { slug: string; title: string; pages: DownloadedPage[] },
  onProgress: (done: number, total: number) => void = () => {},
): Promise<DownloadedTrack> {
  const pages = await caches.open(DOWNLOAD_CACHE);
  const assets = await caches.open(STATIC_CACHE);
  const wanted = new Set<string>();
  let done = 0;
  onProgress(0, track.pages.length);
  for (const p of track.pages) {
    const res = await fetch(p.url, { credentials: "same-origin", redirect: "follow", cache: "no-store" });
    if (!res.ok || res.redirected) throw new Error(`Could not download ${p.title} (${res.redirected ? "signed out?" : res.status}).`);
    const html = await res.clone().text();
    await pages.put(p.url, res);
    for (const a of assetUrls(html)) wanted.add(a);
    onProgress(++done, track.pages.length);
  }
  for (const a of wanted) {
    if (await assets.match(a)) continue;
    const r = await fetch(a);
    if (r.ok) await assets.put(a, r);
  }
  const entry: DownloadedTrack = { slug: track.slug, title: track.title, pages: track.pages, savedAt: new Date().toISOString() };
  writeIndex({ ...readIndex(), [track.slug]: entry });
  return entry;
}

export async function removeTrack(slug: string) {
  const index = readIndex();
  const entry = index[slug];
  if (!entry) return;
  const stillUsed = new Set(
    Object.values(index)
      .filter((t) => t.slug !== slug)
      .flatMap((t) => t.pages.map((p) => p.url)),
  );
  const cache = await caches.open(DOWNLOAD_CACHE);
  for (const p of entry.pages) if (!stillUsed.has(p.url)) await cache.delete(p.url);
  delete index[slug];
  writeIndex(index);
}

/** Delete every offline copy (used on sign-out: cached pages contain personal notes). */
export async function clearOfflineData() {
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("fa-pages") || k.startsWith("fa-downloads")).map((k) => caches.delete(k)));
  }
  try {
    localStorage.removeItem(INDEX_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** The pages worth saving for a track: its overview plus every written lesson, with its player if it has one. */
export function trackOfflinePages(
  track: { slug: string; title: string },
  lessons: { slug: string; title: string; hasContent: boolean }[],
): DownloadedPage[] {
  const written = lessons.filter((l) => l.hasContent);
  if (!written.length) return [];
  return [
    { url: `/tracks/${track.slug}`, title: `${track.title} — overview` },
    ...written.flatMap((l) => [
      { url: `/lessons/${l.slug}`, title: l.title },
      ...(getPlayLesson(l.slug) ? [{ url: `/lessons/${l.slug}/play`, title: `${l.title} (play)` }] : []),
    ]),
  ];
}
