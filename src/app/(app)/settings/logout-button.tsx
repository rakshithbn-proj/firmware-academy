"use client";

import { Icon } from "@/components/icons";
import { logout } from "../../login/actions";

/** Signs out and clears offline-cached pages and saved quiz progress so they don't outlive the session. */
export function LogoutButton() {
  return (
    <form
      action={logout}
      onSubmit={() => {
        if ("caches" in window) {
          caches.keys().then((keys) => keys.filter((k) => k.startsWith("fa-pages")).forEach((k) => caches.delete(k)));
        }
        try {
          Object.keys(localStorage)
            .filter((k) => k.startsWith("fa-quiz-"))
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
