"use client";

import { useActionState } from "react";
import { createRecoveryCodeAction, type RecoveryState } from "./actions";

export function RecoveryCodeForm({ exists }: { exists: boolean }) {
  const [state, action, pending] = useActionState<RecoveryState, FormData>(createRecoveryCodeAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="current-password" className="text-sm font-medium">
        Current password
      </label>
      <input id="current-password" name="password" type="password" autoComplete="current-password" required className="input" />
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn-secondary" disabled={pending}>
        {pending ? "Creating…" : exists ? "Replace recovery code" : "Create recovery code"}
      </button>
      {state.code && (
        <div role="status" className="text-sm">
          <p>Save this code now. It is shown only once and works for one reset.</p>
          <code className="mt-2 block break-all rounded bg-accent-soft p-3 font-mono" data-testid="recovery-code">
            {state.code}
          </code>
        </div>
      )}
    </form>
  );
}
