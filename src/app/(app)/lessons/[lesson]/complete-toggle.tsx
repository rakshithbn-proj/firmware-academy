"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { enqueue, looksOffline } from "@/lib/outbox";
import { setCompleted } from "./actions";

/** Mark a lesson done (or not). Offline, the change is queued for /api/sync and shown at once (ADR-033). */
export function CompleteToggle({ slug, completed: initial }: { slug: string; completed: boolean }) {
  const router = useRouter();
  const [completed, setDone] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = () =>
    start(async () => {
      const next = !completed;
      const form = new FormData();
      form.set("slug", slug);
      form.set("completed", next ? "1" : "0");
      try {
        await setCompleted(form);
        setDone(next);
        setOffline(false);
        setError(null);
        router.refresh();
      } catch (err) {
        if (looksOffline(err) && enqueue({ kind: "complete", slug, completed: next })) {
          setDone(next);
          setOffline(true);
          setError(null);
          return;
        }
        setError("Couldn't save that. Check your connection and try again.");
      }
    });

  return (
    <div className="flex flex-col gap-1">
      <button type="button" className="btn-secondary w-full" onClick={toggle} disabled={pending} data-testid="toggle-complete">
        <Icon name="check" className="size-4" />
        {completed ? "Mark as not done" : "Mark complete without a quiz"}
      </button>
      {offline && (
        <p className="text-center text-xs text-muted" data-testid="complete-saved-offline">
          Saved offline; it will sync when you reconnect.
        </p>
      )}
      {error && (
        <p role="alert" className="text-center text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
