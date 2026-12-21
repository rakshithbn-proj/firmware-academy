"use client";

import { Icon } from "@/components/icons";
import { clearOfflineData } from "@/lib/offline";
import { logout } from "../../login/actions";

/** Signs out and clears offline-cached and downloaded pages and saved quiz progress so they don't outlive the session. */
export function LogoutButton() {
  return (
    <form
      action={logout}
      onSubmit={() => {
        void clearOfflineData();
        try {
          Object.keys(localStorage)
            .filter((k) => k.startsWith("fa-quiz-") || k.startsWith("fa-drill-"))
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
