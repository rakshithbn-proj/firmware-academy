"use client";

import { useState, useTransition } from "react";
import { SCORE_LABELS } from "@/lib/learning/design";
import { saveScoresAction } from "../actions";

type Item = { id: string; label: string; sectionTitle: string };

export function SelfAssessment({ id, items, initial }: { id: number; items: Item[]; initial: Record<string, number> }) {
  const [scores, setScores] = useState<Record<string, number>>(initial);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState("");
  const done = items.filter((i) => scores[i.id] !== undefined).length;

  let lastSection = "";
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          await saveScoresAction(id, scores);
          setStatus("Self-assessment saved.");
        });
      }}
      data-testid="self-assessment"
    >
      {items.map((item) => {
        const header = item.sectionTitle !== lastSection ? item.sectionTitle : null;
        lastSection = item.sectionTitle;
        return (
          <div key={item.id}>
            {header && <p className="mt-2 mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{header}</p>}
            <fieldset className="rounded-xl bg-surface-2 p-3">
              <legend className="sr-only">{item.label}</legend>
              <p className="text-sm">{item.label}</p>
              <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label={item.label}>
                {SCORE_LABELS.map((label, value) => (
                  <label
                    key={label}
                    className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm ${
                      scores[item.id] === value ? "border-accent bg-accent/10 font-semibold text-accent" : "border-border"
                    }`}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={item.id}
                      value={value}
                      checked={scores[item.id] === value}
                      onChange={() => setScores((s) => ({ ...s, [item.id]: value }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        );
      })}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted">
          {done}/{items.length} rated
        </span>
        <button type="submit" className="btn-primary" disabled={pending} data-testid="save-self-assessment">
          {pending ? "Saving…" : "Save self-assessment"}
        </button>
      </div>
      {status && (
        <p role="status" className="text-sm text-accent">
          {status}
        </p>
      )}
    </form>
  );
}
