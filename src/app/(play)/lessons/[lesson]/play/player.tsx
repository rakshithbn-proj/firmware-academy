"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ContextScreen, PlayLesson } from "@/lib/play/types";
import type { Beats } from "./beats";
import { usePlace } from "./place";
import { Context, ScreenView } from "./screens";

export function Player({ lesson, topic }: { lesson: PlayLesson; topic: string }) {
  const total = lesson.screens.length;
  const [at, go] = usePlace(lesson.slug, total);
  const moved = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const context = useRef<HTMLDialogElement>(null);
  const beats = useRef<Beats>(null);

  // A new screen starts at its top, and screen readers hear its title.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [at]);

  const move = (to: number) => {
    moved.current = true;
    go(to);
  };
  const step = (by: 1 | -1) => {
    if (!beats.current?.move(by)) move(at! + by);
  };
  const screen = at === null ? null : lesson.screens[at];

  return (
    <div className="pt-safe flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 bg-bg">
        <div className="mx-auto flex w-full max-w-xl items-center gap-2 px-2 py-1">
          <Link href={`/lessons/${lesson.slug}`} className="btn-ghost px-3" aria-label="Close">
            <span aria-hidden>✕</span>
          </Link>
          <div
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={(at ?? 0) + 1}
            className="flex flex-1 gap-1"
          >
            {lesson.screens.map((_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${at !== null && i <= at ? "bg-accent" : "bg-border"}`} />
            ))}
          </div>
          <button type="button" className="btn-ghost px-3" disabled={!at} onClick={() => context.current?.showModal()}>
            Context
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-3 pb-6">
        {screen && at !== null && (
          <>
            <h1 ref={heading} tabIndex={-1} className="mb-4 text-2xl leading-tight font-bold outline-none" data-testid="play-title">
              {screen.kind === "context" ? lesson.title : screen.kind === "aloud" ? "Say it aloud" : screen.title}
            </h1>
            <ScreenView key={at} screen={screen} topic={topic} lesson={lesson} beats={beats} />
          </>
        )}
      </main>

      <footer className="sticky bottom-0 z-10 border-t border-border bg-bg pb-safe">
        <div className="mx-auto grid w-full max-w-xl grid-cols-[auto_1fr] gap-3 px-4 py-3">
          <button type="button" className="btn-secondary" disabled={!at} onClick={() => step(-1)}>
            Back
          </button>
          {at === total - 1 ? (
            <button key="again" type="button" className="btn-secondary" onClick={() => move(0)}>
              Start again
            </button>
          ) : (
            <button key="next" type="button" className="btn-primary" disabled={at === null} onClick={() => step(1)}>
              {at === 0 ? "Start" : "Next"}
            </button>
          )}
        </div>
      </footer>

      <dialog
        ref={context}
        aria-labelledby="context-title"
        className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-border bg-bg p-4 text-text backdrop:bg-black/60"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="context-title" className="text-lg font-bold">
            Context
          </h2>
          <form method="dialog">
            <button className="btn-secondary">Back to the lesson</button>
          </form>
        </div>
        <Context screen={lesson.screens[0] satisfies ContextScreen} />
      </dialog>
    </div>
  );
}
