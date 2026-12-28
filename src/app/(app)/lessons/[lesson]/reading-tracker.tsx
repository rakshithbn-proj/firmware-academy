"use client";

import { useEffect, useRef, useState } from "react";

/** The last h2/h3 whose top has scrolled above the viewport's upper third. */
function currentAnchor(article: HTMLElement): string | null {
  let anchor: string | null = null;
  for (const h of article.querySelectorAll<HTMLElement>("h2[id], h3[id]")) {
    if (h.getBoundingClientRect().top < window.innerHeight / 3) anchor = h.id;
    else break;
  }
  return anchor;
}

function progress(article: HTMLElement): number {
  const rect = article.getBoundingClientRect();
  const total = rect.height - window.innerHeight;
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, -rect.top / total));
}

/**
 * Exact resume: restores the saved section on open (unless the URL already targets one), shows a
 * reading-progress bar, and saves the position while reading and when the page is hidden.
 */
export function ReadingTracker({ slug, saved }: { slug: string; saved: { pct: number; anchor: string | null } | null }) {
  const [pct, setPct] = useState(0);
  const [resumed, setResumed] = useState<string | null>(null);
  const last = useRef<string>("");
  const restored = useRef<string | null>(null);

  useEffect(() => {
    const article = document.getElementById("lesson-body");
    if (!article) return;

    // Once per lesson: saving a bookmark or note refreshes `saved`, which must not move the reader.
    const first = restored.current !== slug;
    restored.current = slug;
    if (first && !window.location.hash && saved && (saved.anchor || saved.pct > 0.02) && saved.pct < 0.98) {
      const target = saved.anchor ? document.getElementById(saved.anchor) : null;
      if (target) target.scrollIntoView({ block: "start" });
      else window.scrollTo({ top: article.offsetTop + saved.pct * (article.offsetHeight - window.innerHeight) });
      setResumed(target?.textContent ?? `${Math.round(saved.pct * 100)}%`);
    }

    const send = (beacon: boolean) => {
      const body = JSON.stringify({ slug, pct: Math.round(progress(article) * 1000) / 1000, anchor: currentAnchor(article) });
      if (body === last.current) return;
      last.current = body;
      if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/reading", new Blob([body], { type: "text/plain" }));
      else fetch("/api/reading", { method: "POST", body, keepalive: true }).catch(() => {});
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setPct(progress(article));
      clearTimeout(timer);
      timer = setTimeout(() => send(false), 1500);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") send(true);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, [slug, saved]);

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 h-0.5 lg:left-60" aria-hidden>
        <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(pct * 100)}%` }} />
      </div>
      {resumed && (
        <div
          role="status"
          data-testid="resumed"
          className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-text py-1 pr-1 pl-4 text-sm text-bg shadow-lg lg:bottom-6"
        >
          <span className="min-w-0 flex-1 truncate">Resumed at: {resumed}</span>
          <button
            type="button"
            className="min-h-11 shrink-0 font-semibold underline"
            onClick={() => {
              window.scrollTo({ top: 0 });
              setResumed(null);
            }}
          >
            Start over
          </button>
          <button type="button" className="min-h-11 min-w-11 shrink-0" aria-label="Dismiss" onClick={() => setResumed(null)}>
            ✕
          </button>
        </div>
      )}
    </>
  );
}
