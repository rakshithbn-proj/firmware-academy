"use client";

import { useActionState } from "react";
import { createAiLessonAction, createManualLessonAction, type FormState } from "../actions";

function Hidden({ fields }: { fields: Record<string, string> }) {
  return Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
}

export function AiLessonForm({ fields, mock }: { fields: Record<string, string>; mock: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createAiLessonAction, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <Hidden fields={fields} />
      <p className="text-sm text-muted">
        Claude explains these lines{mock ? " (mock mode: no real AI call)" : ""}. Only citations that point inside the selected lines are
        kept; the quoted code always comes from GitHub, never from the model.
      </p>
      <button type="submit" className="btn-primary" disabled={pending} data-testid="explain-ai">
        {pending ? "Explaining…" : "Explain with AI"}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function ManualLessonForm({ fields, defaultTitle }: { fields: Record<string, string>; defaultTitle: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createManualLessonAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <Hidden fields={fields} />
      <div className="flex flex-col gap-1">
        <label htmlFor="title" className="text-sm font-medium">
          Title
        </label>
        <input id="title" name="title" className="input" defaultValue={defaultTitle} required minLength={3} maxLength={200} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium">
          Your explanation (markdown)
        </label>
        <textarea
          id="notes"
          name="notes"
          className="input min-h-40"
          placeholder="What does this code do, and why is it written this way?"
        />
      </div>
      <button type="submit" className="btn-secondary" disabled={pending} data-testid="save-manual-lesson">
        {pending ? "Saving…" : "Save lesson"}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
