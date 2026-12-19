"use client";

import { useActionState } from "react";
import { Icon } from "./icons";

type State = { error?: string; message?: string };

/**
 * A one-button form bound to a server action that returns { error?, message? }.
 * Shows a pending label while the (possibly slow, AI-backed) action runs.
 */
export function ActionButton({
  action,
  fields,
  label,
  pendingLabel,
  icon,
  variant = "secondary",
  className = "",
  testId,
}: {
  action: (prev: State, formData: FormData) => Promise<State>;
  fields: Record<string, string>;
  label: string;
  pendingLabel: string;
  icon?: string;
  variant?: "primary" | "secondary";
  className?: string;
  testId?: string;
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  return (
    <form action={formAction} className={className}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" disabled={pending} className={`${variant === "primary" ? "btn-primary" : "btn-secondary"} w-full`} data-testid={testId}>
        {icon && <Icon name={icon} className={`size-4 ${pending ? "animate-pulse" : ""}`} />}
        {pending ? pendingLabel : label}
      </button>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="mt-2 text-sm text-accent">
          {state.message}
        </p>
      )}
    </form>
  );
}
