"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flush, OUTBOX_EVENT, readOutbox } from "@/lib/outbox";

/**
 * Replays the offline outbox (ADR-033): on load, when the connection returns, and when the app comes
 * back to the foreground. Shows how many changes are waiting, so nothing looks saved that isn't.
 */
export function OutboxSync() {
  const router = useRouter();
  const [pending, setPending] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const busy = useRef(false);

  const sync = useCallback(async () => {
    if (busy.current || readOutbox().length === 0) return;
    busy.current = true;
    try {
      const out = await flush();
      if (out.error === "unauthorized") setNote("Sign in again to sync your offline changes.");
      else if (out.rejected.length) setNote(`${out.rejected.length} offline change${out.rejected.length === 1 ? "" : "s"} could not be applied and ${out.rejected.length === 1 ? "was" : "were"} discarded.`);
      else setNote(null);
      if (out.sent > 0) router.refresh();
    } finally {
      busy.current = false;
      setPending(readOutbox().length);
    }
  }, [router]);

  useEffect(() => {
    const update = () => setPending(readOutbox().length);
    const onVisible = () => document.visibilityState === "visible" && void sync();
    update();
    void sync();
    window.addEventListener(OUTBOX_EVENT, update);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(OUTBOX_EVENT, update);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync]);

  if (pending === 0 && !note) return null;
  return (
    <div role="status" className="card mb-4 flex items-center justify-between gap-3 border-accent text-sm" data-testid="outbox-status">
      <span>
        {pending > 0 ? `${pending} change${pending === 1 ? "" : "s"} saved offline, waiting to sync.` : note}
      </span>
      {pending > 0 && (
        <button type="button" className="btn-secondary min-h-11 shrink-0 px-3 text-xs" onClick={() => void sync()} data-testid="outbox-sync-now">
          Sync now
        </button>
      )}
    </div>
  );
}
