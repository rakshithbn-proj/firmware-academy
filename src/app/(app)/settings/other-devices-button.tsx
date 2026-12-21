"use client";

import { useActionState } from "react";
import { logoutOtherDevices, type RevokeState } from "../../login/actions";

/** Revokes every session except this one (e.g. after losing a phone). */
export function OtherDevicesButton({ others }: { others: number }) {
  const [state, action, pending] = useActionState<RevokeState, FormData>(logoutOtherDevices, {});
  return (
    <form action={action} className="mt-3">
      <button type="submit" className="btn-secondary w-full" disabled={pending || others === 0} data-testid="logout-others">
        {pending ? "Signing out…" : "Sign out all other devices"}
      </button>
      {state.revoked !== undefined && (
        <p className="mt-2 text-sm text-muted" role="status" data-testid="logout-others-result">
          Signed out {state.revoked} other {state.revoked === 1 ? "session" : "sessions"}.
        </p>
      )}
    </form>
  );
}
