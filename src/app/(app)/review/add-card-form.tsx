"use client";

import { useActionState, useEffect, useRef } from "react";
import { addCardAction, type AddCardState } from "./actions";

export function AddCardForm() {
  const [state, action, pending] = useActionState<AddCardState, FormData>(addCardAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.message) formRef.current?.reset();
  }, [state]);
  return (
    <details className="card">
      <summary className="cursor-pointer text-sm font-semibold">Add your own card</summary>
      <form ref={formRef} action={action} className="mt-3 flex flex-col gap-2">
        <textarea name="front" required rows={2} placeholder="Front (question)" className="input py-2" />
        <textarea name="back" required rows={3} placeholder="Back (answer, markdown ok)" className="input py-2" />
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Adding…" : "Add card"}
        </button>
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.message && <p className="text-sm text-accent">{state.message}</p>}
      </form>
    </details>
  );
}
