"use client";

import { useActionState } from "react";
import { type FormState, openRepoAction } from "./actions";

export function OpenRepoForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(openRepoAction, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="repo" className="text-sm font-medium">
        Any public repository
      </label>
      <div className="flex gap-2">
        <input
          id="repo"
          name="repo"
          className="input min-w-0 flex-1"
          placeholder="owner/repo or github.com URL"
          autoCapitalize="off"
          autoCorrect="off"
          required
        />
        <button type="submit" className="btn-primary" disabled={pending} data-testid="open-repo">
          Open
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
