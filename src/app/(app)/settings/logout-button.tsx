"use client";

import { Icon } from "@/components/icons";
import { clearOfflineData } from "@/lib/offline";
import { OUTBOX_KEY, readOutbox } from "@/lib/outbox";
import { logout } from "../../login/actions";

/**
 * Signs out and clears offline-cached and downloaded pages, saved quiz, drill and Studio drafts and the offline outbox, so
 * they don't outlive the session (ADR-017, ADR-033). Unsynced changes would be lost, so ask first.
 */
export function LogoutButton() {
  return (
    <form
      action={logout}
      onSubmit={(e) => {
        const unsynced = readOutbox().length;
        if (unsynced > 0 && !window.confirm(`${unsynced} change${unsynced === 1 ? "" : "s"} made offline ${unsynced === 1 ? "has" : "have"} not synced yet and will be lost. Sign out anyway?`)) {
          e.preventDefault();
          return;
        }
        void clearOfflineData();
        try {
          Object.keys(localStorage)
            .filter((k) => k.startsWith("fa-quiz-") || k.startsWith("fa-drill-") || k.startsWith("fa-studio-") || k.startsWith("fa-play-") || k === OUTBOX_KEY)
            .forEach((k) => localStorage.removeItem(k));
        } catch {
          /* storage unavailable */
        }
      }}
    >
      <button type="submit" className="btn-secondary w-full text-danger" data-testid="logout">
        <Icon name="logout" className="size-4" /> Sign out
      </button>
    </form>
  );
}
