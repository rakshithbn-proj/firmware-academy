"use client";

import { useEffect, useRef, useState } from "react";
import { COMPETENCIES, MAX_PART, MAX_TITLE, PARTS, SCOPE_TITLES, SCOPES, spokenSeconds, type StoryFields, storyHints } from "@/lib/learning/stories";
import { deleteStoryAction, saveStoryAction } from "../actions";

type SaveState = "saved" | "saving" | "error";
const SAVE_LABEL: Record<SaveState, string> = { saved: "Saved", saving: "Saving…", error: "Not saved. Check your connection and keep typing to retry." };

export function StoryEditor({ id, initial }: { id: number; initial: StoryFields }) {
  const [s, setS] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = async () => {
    timer.current = null;
    const sent = latest.current;
    try {
      const ok = await saveStoryAction(id, sent);
      if (latest.current === sent) setState(ok ? "saved" : "error");
    } catch {
      setState("error");
    }
  };
  const flush = useRef(save);
  useEffect(() => {
    flush.current = save;
  });
  // Leaving the page within the delay still saves the last edits.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        void flush.current();
      }
    },
    [],
  );

  const update = (change: Partial<StoryFields>) => {
    latest.current = { ...latest.current, ...change };
    setS(latest.current);
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush.current(), 1000);
  };

  const hints = storyHints(s);
  const secs = spokenSeconds(s);
  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-col gap-3">
        <label className="text-sm font-semibold" htmlFor="story-title">
          Title
        </label>
        <input
          id="story-title"
          className="input"
          value={s.title}
          maxLength={MAX_TITLE}
          placeholder="Cold-start bootloader failure"
          onChange={(e) => update({ title: e.target.value })}
          data-testid="story-title"
        />
        <label className="text-sm font-semibold" htmlFor="story-scope">
          How far did it reach?
        </label>
        <select
          id="story-scope"
          className="input"
          value={s.scope}
          onChange={(e) => update({ scope: SCOPES.find((x) => x === e.target.value) ?? "component" })}
          data-testid="story-scope"
        >
          {SCOPES.map((x) => (
            <option key={x} value={x}>
              {SCOPE_TITLES[x]}
            </option>
          ))}
        </select>
        <fieldset>
          <legend className="text-sm font-semibold">What it shows</legend>
          <div className="mt-1 grid sm:grid-cols-2">
            {COMPETENCIES.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[var(--accent)]"
                  checked={s.competencies.includes(c.id)}
                  onChange={(e) =>
                    update({ competencies: COMPETENCIES.map((x) => x.id).filter((x) => (x === c.id ? e.target.checked : s.competencies.includes(x))) })
                  }
                  data-testid={`shows-${c.id}`}
                />
                {c.title}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {PARTS.map((p) => (
        <div key={p.id} className="card flex flex-col gap-2">
          <label className="font-semibold" htmlFor={`story-${p.id}`}>
            {p.title}
          </label>
          <p className="text-xs text-muted" id={`story-${p.id}-hint`}>
            {p.hint}
          </p>
          <textarea
            id={`story-${p.id}`}
            className={`input leading-relaxed ${p.id === "action" ? "min-h-48" : "min-h-24"}`}
            value={s[p.id]}
            maxLength={MAX_PART}
            aria-describedby={`story-${p.id}-hint`}
            onChange={(e) => update({ [p.id]: e.target.value })}
            data-testid={`story-${p.id}`}
          />
        </div>
      ))}

      <section className="card text-sm" data-testid="story-hints">
        <p className="font-semibold">
          About {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} spoken
        </p>
        {hints.length > 0 ? (
          <ul className="mt-2 list-disc pl-5 text-muted">
            {hints.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-muted">Nothing obvious is missing. Now say it out loud.</p>
        )}
      </section>

      <div className="flex items-center justify-between gap-3">
        <span className={`text-sm ${state === "error" ? "text-danger" : "text-muted"}`} role="status" data-testid="story-save-state">
          {SAVE_LABEL[state]}
        </span>
        <form
          action={deleteStoryAction}
          onSubmit={(e) => {
            if (!confirm("Delete this story? This can't be undone.")) return e.preventDefault();
            if (timer.current) clearTimeout(timer.current);
            timer.current = null;
          }}
        >
          <input type="hidden" name="id" value={id} />
          <button type="submit" className="btn-ghost text-danger" data-testid="delete-story">
            Delete
          </button>
        </form>
      </div>
    </div>
  );
}
