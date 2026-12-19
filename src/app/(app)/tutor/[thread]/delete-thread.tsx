"use client";

import { Icon } from "@/components/icons";
import { deleteThreadAction } from "../actions";

export function DeleteThreadButton({ id }: { id: number }) {
  return (
    <form
      action={deleteThreadAction}
      onSubmit={(e) => {
        if (!confirm("Delete this conversation?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn-ghost px-2" aria-label="Delete conversation">
        <Icon name="trash" className="size-5" />
      </button>
    </form>
  );
}
