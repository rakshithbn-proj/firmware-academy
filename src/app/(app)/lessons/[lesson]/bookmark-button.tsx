"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toggleBookmarkAction } from "./actions";

const FAILED = "Not saved. Check your connection.";

/** Stays in reach while reading: bookmarks the whole lesson, or the section currently at the top of the screen. */
export function BookmarkButton({
  slug,
  lessonTitle,
  initialLesson,
}: {
  slug: string;
  lessonTitle: string;
  initialLesson: boolean;
}) {
  const [lessonOn, setLessonOn] = useState(initialLesson);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const sectionNow = () => {
    let el: HTMLElement | null = null;
    for (const h of document.querySelectorAll<HTMLElement>("#lesson-body h2[id], #lesson-body h3[id]")) {
      if (h.getBoundingClientRect().top < window.innerHeight / 3) el = h;
      else break;
    }
    return el;
  };

  return (
    <div className="sticky top-0 z-10 -mx-4 mb-4 flex flex-wrap items-center gap-x-2 border-b border-border bg-bg/95 px-4 py-1.5 backdrop-blur lg:-mx-8 lg:px-8">
      <button
        type="button"
        className={`btn-ghost -ml-2 px-2 text-xs ${lessonOn ? "text-accent" : ""}`}
        aria-pressed={lessonOn}
        disabled={pending}
        data-testid="bookmark-lesson"
        onClick={() =>
          start(async () => {
            try {
              setLessonOn(await toggleBookmarkAction(slug, "", lessonTitle));
              setNote(null);
            } catch {
              setNote(FAILED);
            }
          })
        }
      >
        <Icon name="bookmark" className="size-4" fill={lessonOn ? "currentColor" : "none"} />
        {lessonOn ? "Bookmarked" : "Bookmark lesson"}
      </button>
      <button
        type="button"
        className="btn-ghost px-2 text-xs"
        disabled={pending}
        data-testid="bookmark-section"
        onClick={() =>
          start(async () => {
            const h = sectionNow();
            if (!h) {
              setNote("Scroll to a section first.");
              return;
            }
            try {
              const on = await toggleBookmarkAction(slug, h.id, `${lessonTitle} › ${h.textContent ?? ""}`);
              setNote(on ? `Saved “${h.textContent}”` : `Removed “${h.textContent}”`);
            } catch {
              setNote(FAILED);
            }
          })
        }
      >
        <Icon name="bookmark" className="size-4" /> Bookmark section
      </button>
      <span role="status" className="w-full truncate text-xs text-muted">
        {note}
      </span>
    </div>
  );
}
