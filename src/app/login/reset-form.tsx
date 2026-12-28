"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type LoginState } from "./actions";

export function ResetForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <h2 className="font-semibold">Reset password</h2>
      <p className="text-sm text-muted">Use the recovery code you created in Settings. This signs out every device.</p>
      <label htmlFor="code" className="text-sm font-medium text-muted">
        Recovery code
      </label>
      <input id="code" name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} required className="input font-mono" />
      <label htmlFor="new-password" className="text-sm font-medium text-muted">
        New password
      </label>
      <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={512} required className="input" />
      <label htmlFor="confirm-password" className="text-sm font-medium text-muted">
        Repeat new password
      </label>
      <input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required className="input" />
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn-primary mt-2" disabled={pending}>
        {pending ? "Resetting…" : "Reset password"}
      </button>
      <Link href="/login" className="inline-flex min-h-11 items-center justify-center text-sm text-accent">
        Back to sign in
      </Link>
    </form>
  );
}
