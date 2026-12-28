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
      <summary className="-my-3 cursor-pointer py-3 text-sm font-semibold">Add your own card</summary>
      <form ref={formRef} action={action} className="mt-3 flex flex-col gap-2">
        <label htmlFor="card-front" className="text-sm font-medium">
          Front (question)
        </label>
        <textarea id="card-front" name="front" required rows={2} className="input py-2" />
        <label htmlFor="card-back" className="text-sm font-medium">
          Back (answer, markdown ok)
        </label>
        <textarea id="card-back" name="back" required rows={3} className="input py-2" />
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Adding…" : "Add card"}
        </button>
        {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-accent">{state.message}</p>}
      </form>
    </details>
  );
}
