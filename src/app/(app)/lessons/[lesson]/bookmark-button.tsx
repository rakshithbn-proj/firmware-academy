"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toggleBookmarkAction } from "./actions";

/** Bookmarks the whole lesson, or (section=true) the section currently at the top of the screen. */
export function BookmarkButton({
  slug,
  lessonTitle,
  initialLesson,
  initialSections,
}: {
  slug: string;
  lessonTitle: string;
  initialLesson: boolean;
  initialSections: string[];
}) {
  const [lessonOn, setLessonOn] = useState(initialLesson);
  const [sections, setSections] = useState(initialSections);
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
    <div className="flex gap-2">
      <button
        type="button"
        className={`btn-secondary min-h-9 px-3 text-xs ${lessonOn ? "text-accent" : ""}`}
        aria-pressed={lessonOn}
        disabled={pending}
        data-testid="bookmark-lesson"
        onClick={() =>
          start(async () => {
            setLessonOn(await toggleBookmarkAction(slug, "", lessonTitle));
          })
        }
      >
        <Icon name="bookmark" className="size-4" fill={lessonOn ? "currentColor" : "none"} />
        {lessonOn ? "Bookmarked" : "Bookmark"}
      </button>
      <button
        type="button"
        className="btn-secondary min-h-9 px-3 text-xs"
        disabled={pending}
        data-testid="bookmark-section"
        onClick={() =>
          start(async () => {
            const h = sectionNow();
            if (!h) {
              setNote("Scroll to a section first.");
              return;
            }
            const on = await toggleBookmarkAction(slug, h.id, `${lessonTitle} › ${h.textContent ?? ""}`);
            setSections((s) => (on ? [...s, h.id] : s.filter((x) => x !== h.id)));
            setNote(on ? `Bookmarked “${h.textContent}”` : `Removed “${h.textContent}”`);
          })
        }
      >
        <Icon name="bookmark" className="size-4" /> Section{sections.length ? ` (${sections.length})` : ""}
      </button>
      {note && (
        <span role="status" className="sr-only">
          {note}
        </span>
      )}
    </div>
  );
}
