import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Markdown } from "@/components/markdown";
import { EmptyState, PageHeader } from "@/components/ui";
import { allBookmarks, allNotes, history } from "@/lib/db/queries/library";
import { addGeneralNote, removeBookmark, removeNote } from "./actions";

export const metadata: Metadata = { title: "Library" };

const TABS = [
  { id: "notes", label: "Notes" },
  { id: "bookmarks", label: "Bookmarks" },
  { id: "history", label: "History" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const fmt = (d: Date) => d.toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const requested = (await searchParams).tab;
  const tab: Tab = TABS.some((t) => t.id === requested) ? (requested as Tab) : "notes";

  return (
    <>
      <PageHeader title="Library" subtitle="Your notes, bookmarks and learning history." back={{ href: "/more", label: "More" }} />
      <nav className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1" aria-label="Library sections">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/library?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-lg text-sm font-medium ${tab === t.id ? "bg-surface shadow-sm" : "text-muted"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "notes" && <NotesTab />}
      {tab === "bookmarks" && <BookmarksTab />}
      {tab === "history" && <HistoryTab />}
    </>
  );
}

async function NotesTab() {
  const notes = await allNotes();
  return (
    <div className="flex flex-col gap-3">
      <form action={addGeneralNote} className="card">
        <label htmlFor="general-note" className="mb-2 block text-sm font-semibold">
          New note
        </label>
        <textarea id="general-note" name="body" required maxLength={10000} className="input min-h-20 w-full" placeholder="Anything worth remembering…" />
        <button type="submit" className="btn-primary mt-2 w-full">
          Save note
        </button>
      </form>
      {notes.length === 0 ? (
        <EmptyState icon="note" title="No notes yet">
          Add notes at the bottom of any lesson, or here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="library-notes">
          {notes.map((n) => (
            <li key={n.id} className="card text-sm">
              {n.lessonSlug ? (
                <Link href={`/lessons/${n.lessonSlug}`} className="mb-1 block text-xs font-semibold text-accent">
                  {n.lessonTitle}
                </Link>
              ) : (
                <p className="mb-1 text-xs font-semibold text-muted">General</p>
              )}
              <Markdown className="text-sm">{n.body}</Markdown>
              <form action={removeNote} className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>{fmt(n.updatedAt)}</span>
                <input type="hidden" name="id" value={n.id} />
                <ConfirmSubmit message="Delete this note permanently?" className="min-h-11 px-3 text-danger">
                  Delete
                </ConfirmSubmit>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function BookmarksTab() {
  const marks = await allBookmarks();
  if (!marks.length)
    return (
      <EmptyState icon="bookmark" title="No bookmarks yet">
        Use the Bookmark buttons at the top of a lesson to save it or the section you&apos;re reading.
      </EmptyState>
    );
  return (
    <ul className="card divide-y divide-border p-0" data-testid="library-bookmarks">
      {marks.map((b) => (
        <li key={b.id} className="flex items-center gap-2 px-4">
          <Link href={`/lessons/${b.lessonSlug}${b.anchor ? `#${b.anchor}` : ""}`} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2">
            <span className="truncate font-medium">{b.label}</span>
            <span className="text-xs text-muted">{b.anchor ? "Section" : "Lesson"}</span>
          </Link>
          <form action={removeBookmark}>
            <input type="hidden" name="id" value={b.id} />
            <button type="submit" className="min-h-11 px-3 text-xs text-danger">
              Remove
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

async function HistoryTab() {
  const rows = await history(100);
  if (!rows.length) return <EmptyState icon="clock" title="Nothing read yet" />;
  return (
    <ul className="card divide-y divide-border p-0" data-testid="library-history">
      {rows.map((h) => (
        <li key={h.id}>
          <Link href={`/lessons/${h.lessonSlug}`} className="flex min-h-14 flex-col justify-center px-4 py-2">
            <span className="font-medium">{h.lessonTitle}</span>
            <span className="text-xs text-muted">
              {h.trackTitle} · {fmt(h.viewedAt)} UTC
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
