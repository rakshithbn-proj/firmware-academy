"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import { GRADES, previewInterval, type CardState, type Grade } from "@/lib/learning/srs";
import { deleteCardAction, reviewCardAction } from "./actions";

type Card = CardState & { id: number; front: string; back: string; lessonTitle: string | null; lessonSlug: string | null };

const LABEL: Record<Grade, string> = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };
const STYLE: Record<Grade, string> = {
  again: "border-danger/40 text-danger",
  hard: "border-warn/40 text-warn",
  good: "border-accent/40 text-accent",
  easy: "border-accent bg-accent-soft text-accent-strong",
};

export function Reviewer({ cards }: { cards: Card[] }) {
  const [queue, setQueue] = useState(cards);
  const [shown, setShown] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const cardRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);

  // The button just used disappears, so move focus on: to the answer once shown, to the next card once graded.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) (shown ? backRef : cardRef).current?.focus({ preventScroll: true });
  }, [shown, reviewed]);

  const card = queue[0];
  if (!card) {
    return (
      <div className="card flex flex-col items-center gap-2 py-10 text-center" data-testid="review-done">
        <Icon name="check" className="size-10 text-accent" />
        <p className="text-lg font-semibold">{reviewed ? `Done! ${reviewed} reviewed.` : "Nothing due right now."}</p>
        <p className="text-sm text-muted">Generate cards from any lesson, or add your own below.</p>
        <Link href="/tracks" className="btn-secondary mt-2">
          Browse lessons
        </Link>
      </div>
    );
  }

  function reveal() {
    started.current = true;
    setShown(true);
  }

  function grade(g: Grade) {
    startTransition(async () => {
      setError(null);
      try {
        await reviewCardAction(card.id, g);
      } catch {
        setError("Couldn't save that grade. Check your connection and grade the card again.");
        return;
      }
      setReviewed((n) => n + 1);
      setShown(false);
      // "Again" cards come back at the end of this session.
      setQueue((q) => (g === "again" ? [...q.slice(1), { ...q[0], repetitions: 0, intervalDays: 0 }] : q.slice(1)));
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted" data-testid="review-remaining">
        {queue.length} remaining · {reviewed} reviewed
      </p>
      {/* Tapping anywhere on the card is a shortcut; "Show answer" is the real control. */}
      <div ref={cardRef} tabIndex={-1} onClick={shown ? undefined : reveal} className="card flex min-h-56 flex-col gap-4" data-testid="flashcard">
        {card.lessonTitle && <span className="chip self-start">{card.lessonTitle}</span>}
        <Markdown className="text-lg font-semibold">{card.front}</Markdown>
        {shown ? (
          <div ref={backRef} tabIndex={-1} className="border-t border-border pt-4" data-testid="flashcard-back">
            <Markdown>{card.back}</Markdown>
          </div>
        ) : (
          <button type="button" className="btn-secondary mt-auto" data-testid="show-answer">
            Show answer
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {shown && (
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              disabled={pending}
              onClick={() => grade(g)}
              className={`btn flex-col gap-0 border bg-surface px-1 ${STYLE[g]}`}
              data-testid={`grade-${g}`}
            >
              <span>{LABEL[g]}</span>
              <span className="text-[11px] font-normal opacity-80">{previewInterval(card, g)}</span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className="btn-ghost self-center text-xs"
        disabled={pending}
        onClick={() => {
          if (!confirm("Delete this card permanently?")) return;
          startTransition(async () => {
            setError(null);
            try {
              await deleteCardAction(card.id);
            } catch {
              setError("Couldn't delete the card. Check your connection and try again.");
              return;
            }
            setShown(false);
            setQueue((q) => q.slice(1));
          });
        }}
      >
        <Icon name="trash" className="size-4" /> Delete card
      </button>
    </div>
  );
}
