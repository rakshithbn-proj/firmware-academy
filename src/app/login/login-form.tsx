"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <label htmlFor="password" className="text-sm font-medium text-muted">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        className="input"
      />
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn-primary mt-2" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <Link href="/login?reset=1" className="inline-flex min-h-11 items-center justify-center text-sm text-accent">
        Forgot password?
      </Link>
    </form>
  );
}
