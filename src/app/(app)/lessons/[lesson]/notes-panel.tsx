"use client";

import dynamic from "next/dynamic";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { enqueue, looksOffline } from "@/lib/outbox";
import { addNoteAction, deleteNoteAction } from "./actions";

function PlainText({ children, className = "" }: { children: string; className?: string }) {
  return <p className={`whitespace-pre-wrap ${className}`}>{children}</p>;
}

// The markdown renderer is about 90 KB; load it only when there is a note to show. Offline it may not load: show the text as typed.
const Markdown = dynamic(() =>
  import("@/components/markdown").then(
    (m) => m.Markdown,
    () => PlainText,
  ),
);

type Note = { id: number; body: string; updatedAt: string; offline?: boolean };

export function NotesPanel({ slug, initial }: { slug: string; initial: Note[] }) {
  const [notes, setNotes] = useState(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <section className="card mt-6" aria-labelledby="notes-heading" data-testid="notes-panel">
      <h2 id="notes-heading" className="mb-3 flex items-center gap-2 font-semibold">
        <Icon name="note" className="size-5 text-muted" /> My notes
      </h2>
      {notes.length > 0 && (
        <ul className="mb-3 flex flex-col gap-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl bg-surface-2 p-3 text-sm" data-testid="note">
              <Markdown className="text-sm">{n.body}</Markdown>
              <div className="mt-1 flex items-center justify-between text-xs text-muted">
                <span>
                  {new Date(n.updatedAt).toLocaleDateString("en", { month: "short", day: "numeric" })}
                  {n.offline && <span data-testid="note-offline"> · saved offline, not synced yet</span>}
                </span>
                {!n.offline && (
                <button
                  type="button"
                  className="min-h-11 px-3 text-danger"
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm("Delete this note permanently?")) return;
                    start(async () => {
                      try {
                        await deleteNoteAction(n.id);
                        setNotes((xs) => xs.filter((x) => x.id !== n.id));
                        setError(null);
                      } catch {
                        setError("Couldn't delete the note. Check your connection.");
                      }
                    });
                  }}
                >
                  Delete
                </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const body = draft.trim();
          if (!body) return;
          start(async () => {
            try {
              const n = await addNoteAction(slug, body);
              setNotes((xs) => [...xs, n]);
              setDraft("");
              setError(null);
            } catch (err) {
              // Offline: queue it for /api/sync and show it now, marked as not yet synced (ADR-033).
              if (looksOffline(err) && enqueue({ kind: "note", slug, body })) {
                setNotes((xs) => [...xs, { id: -Date.now(), body, updatedAt: new Date().toISOString(), offline: true }]);
                setDraft("");
                setError(null);
                return;
              }
              setError("Couldn't save the note. Check your connection.");
            }
          });
        }}
      >
        <label htmlFor="note-input" className="sr-only">
          New note
        </label>
        <textarea
          id="note-input"
          className="input min-h-20 w-full"
          placeholder="Write a note (markdown supported)…"
          value={draft}
          maxLength={10000}
          onChange={(e) => setDraft(e.target.value)}
        />
        {error && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary mt-2 w-full" disabled={pending || !draft.trim()} data-testid="save-note">
          Save note
        </button>
      </form>
    </section>
  );
}
