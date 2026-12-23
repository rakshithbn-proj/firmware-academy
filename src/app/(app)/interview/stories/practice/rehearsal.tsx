"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { CRITERIA, GOOD_POINTS, MAX_POINTS, PARTS, type PartId, PRACTICE_SECONDS } from "@/lib/learning/stories";
import { practiseAction, savePracticeAction } from "../actions";

type Story = { id: number; title: string; matches: boolean; parts: Record<PartId, string> };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Question → answer out loud with a timer → pick the story told, compare with the written version, rate it. */
export function Rehearsal({ question, stories }: { question: { id: string; text: string; competency: string }; stories: Story[] }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [done, setDone] = useState(false);
  const [storyId, setStoryId] = useState<number | null>(stories.find((s) => s.matches)?.id ?? null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [points, setPoints] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (startedAt === null || done) return;
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => clearInterval(t);
  }, [startedAt, done]);

  const story = stories.find((s) => s.id === storyId);
  const rated = CRITERIA.filter((c) => scores[c.id] !== undefined).length;

  return (
    <div className="flex flex-col gap-4">
      <section className="card">
        <p className="text-lg font-semibold" data-testid="story-question">
          {question.text}
        </p>
        {done && <p className="mt-1 text-sm text-muted">Asks about: {question.competency}</p>}
      </section>

      {!done && (
        <div className="card flex items-center justify-between gap-3">
          <span className={`font-mono text-2xl font-bold tabular-nums ${seconds > PRACTICE_SECONDS ? "text-danger" : ""}`} role="timer">
            {clock(seconds)}
          </span>
          {startedAt === null ? (
            <button type="button" className="btn-primary" onClick={() => setStartedAt(Date.now())} data-testid="start-telling">
              Start talking
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={() => setDone(true)} data-testid="done-telling">
              Done
            </button>
          )}
        </div>
      )}
      {!done && <p className="text-xs text-muted">Aim for 2 to 3 minutes. Nothing is recorded. Your stories appear when you are done.</p>}

      {done && (
        <>
          <section className="card flex flex-col gap-3">
            <label className="text-sm font-semibold" htmlFor="told-story">
              Which story did you tell?
            </label>
            <select
              id="told-story"
              className="input"
              value={storyId ?? ""}
              onChange={(e) => setStoryId(e.target.value ? Number(e.target.value) : null)}
              data-testid="told-story"
            >
              <option value="">One I haven&apos;t written down</option>
              {stories.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            {story && (
              <details data-testid="written-story">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Compare with what you wrote</summary>
                <dl className="text-sm">
                  {PARTS.filter((p) => story.parts[p.id].trim()).map((p) => (
                    <div key={p.id} className="mb-3">
                      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{p.title}</dt>
                      <dd className="whitespace-pre-wrap">{story.parts[p.id]}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </section>

          {points === null ? (
            <section className="card flex flex-col gap-4" data-testid="story-rating">
              <h2 className="font-semibold">Rate what you said ({clock(seconds)})</h2>
              {CRITERIA.map((c) => (
                <div key={c.id} role="radiogroup" aria-label={c.label}>
                  <p className="text-sm">{c.label}</p>
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    {["No", "Partly", "Yes"].map((label, v) => (
                      <label
                        key={label}
                        className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm has-focus-visible:outline-2 ${scores[c.id] === v ? "border-accent bg-accent-soft font-semibold text-accent-strong" : "border-border"}`}
                      >
                        <input
                          type="radio"
                          className="sr-only"
                          name={c.id}
                          checked={scores[c.id] === v}
                          onChange={() => setScores((s) => ({ ...s, [c.id]: v }))}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="btn-primary"
                disabled={pending || rated < CRITERIA.length}
                data-testid="save-practice"
                onClick={() =>
                  start(async () => {
                    try {
                      const p = await savePracticeAction({ questionId: question.id, storyId, seconds: Math.min(seconds, 3600), scores });
                      setPoints(p);
                      setError(p === null);
                    } catch {
                      setError(true);
                    }
                  })
                }
              >
                {pending ? "Saving…" : rated < CRITERIA.length ? `${rated}/${CRITERIA.length} rated` : "Save"}
              </button>
              {error && (
                <p role="alert" className="text-sm text-danger">
                  Couldn&apos;t save. Your ratings are still here; try again.
                </p>
              )}
            </section>
          ) : (
            <section className="card flex flex-col gap-3" role="status" data-testid="practice-result">
              <p className="font-semibold">
                {points}/{MAX_POINTS}. {points >= GOOD_POINTS ? "That is interview level." : `Aim for ${GOOD_POINTS}: work on what you rated lowest.`}
              </p>
              <form action={practiseAction}>
                <button type="submit" className="btn-primary w-full">
                  Next question
                </button>
              </form>
              <Link href={story ? `/interview/stories/${story.id}` : "/interview/stories"} className="btn-secondary">
                {story ? "Improve the written story" : "Back to the story bank"}
              </Link>
            </section>
          )}
        </>
      )}
    </div>
  );
}
