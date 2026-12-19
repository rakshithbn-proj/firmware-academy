"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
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
  const [pending, startTransition] = useTransition();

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

  function grade(g: Grade) {
    startTransition(async () => {
      await reviewCardAction(card.id, g);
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
      <button
        type="button"
        onClick={() => setShown(true)}
        disabled={shown}
        className="card flex min-h-56 flex-col items-stretch gap-4 text-left disabled:cursor-default"
        aria-label={shown ? "Card" : "Tap to reveal answer"}
        data-testid="flashcard"
      >
        {card.lessonTitle && <span className="chip self-start">{card.lessonTitle}</span>}
        <Markdown className="text-lg font-semibold">{card.front}</Markdown>
        {shown ? (
          <div className="border-t border-border pt-4" data-testid="flashcard-back">
            <Markdown>{card.back}</Markdown>
          </div>
        ) : (
          <span className="mt-auto text-center text-sm text-muted">Tap to reveal</span>
        )}
      </button>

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
            await deleteCardAction(card.id);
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
