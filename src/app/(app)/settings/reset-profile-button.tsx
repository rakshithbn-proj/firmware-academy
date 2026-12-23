"use client";

import { useFormStatus } from "react-dom";
import { resetStudyProfileAction } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-secondary w-full text-danger" disabled={pending} data-testid="profile-reset">
      {pending ? "Resetting…" : "Reset study profile"}
    </button>
  );
}

/** Clears the role, daily time and 90-day plan after a confirmation. Learning progress is kept. */
export function ResetProfileButton() {
  return (
    <form
      action={resetStudyProfileAction}
      onSubmit={(e) => {
        if (!window.confirm("Reset your study profile? Your target role, daily time and 90-day plan dates will be cleared. Lessons, scores, notes and flashcards are kept.")) {
          e.preventDefault();
        }
      }}
      className="mt-4 border-t border-border pt-4"
    >
      <Submit />
      <p className="mt-2 text-xs text-muted">Clears the role, daily time and 90-day plan. Your learning progress is kept.</p>
    </form>
  );
}
