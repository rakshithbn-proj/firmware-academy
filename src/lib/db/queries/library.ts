import "server-only";
import { requireSession } from "@/lib/auth/session";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { LessonStats } from "@/lib/learning/recommend";
import { db } from "../client";
import { bookmarks, lessonProgress, lessons, lessonViews, modules, notes, tracks } from "../schema";

// ─── Notes ───────────────────────────────────────────────────────────────────

export async function addNote(lessonId: number | null, body: string, now?: Date) {
  await requireSession();
  const [row] = await db()
    .insert(notes)
    .values({ lessonId, body, ...(now ? { createdAt: now, updatedAt: now } : {}) })
    .returning();
  return row;
}

export async function updateNote(id: number, body: string) {
  await requireSession();
  const [row] = await db().update(notes).set({ body }).where(eq(notes.id, id)).returning();
  return row ?? null;
}

export async function deleteNote(id: number) {
  await requireSession();
  await db().delete(notes).where(eq(notes.id, id));
}

export async function notesForLesson(lessonId: number) {
  await requireSession();
  return db().select().from(notes).where(eq(notes.lessonId, lessonId)).orderBy(asc(notes.createdAt));
}

export async function allNotes() {
  await requireSession();
  return db()
    .select({ id: notes.id, body: notes.body, updatedAt: notes.updatedAt, lessonSlug: lessons.slug, lessonTitle: lessons.title })
    .from(notes)
    .leftJoin(lessons, eq(notes.lessonId, lessons.id))
    .orderBy(desc(notes.updatedAt));
}

// ─── Bookmarks ───────────────────────────────────────────────────────────────

/** Toggle a bookmark on a lesson (anchor "") or one of its sections. Returns the new state. */
export async function toggleBookmark(lessonId: number, anchor: string, label: string): Promise<boolean> {
  await requireSession();
  const deleted = await db()
    .delete(bookmarks)
    .where(and(eq(bookmarks.lessonId, lessonId), eq(bookmarks.anchor, anchor)))
    .returning({ id: bookmarks.id });
  if (deleted.length) return false;
  await db().insert(bookmarks).values({ lessonId, anchor, label }).onConflictDoNothing();
  return true;
}

export async function bookmarksForLesson(lessonId: number) {
  await requireSession();
  return db().select().from(bookmarks).where(eq(bookmarks.lessonId, lessonId));
}

export async function allBookmarks() {
  await requireSession();
  return db()
    .select({ id: bookmarks.id, anchor: bookmarks.anchor, label: bookmarks.label, createdAt: bookmarks.createdAt, lessonSlug: lessons.slug, lessonTitle: lessons.title })
    .from(bookmarks)
    .innerJoin(lessons, eq(bookmarks.lessonId, lessons.id))
    .orderBy(desc(bookmarks.createdAt));
}

export async function deleteBookmark(id: number) {
  await requireSession();
  await db().delete(bookmarks).where(eq(bookmarks.id, id));
}

// ─── History and exact resume ────────────────────────────────────────────────

const COLLAPSE_MINUTES = 30;

/** Record a visit; repeat visits to the same lesson within 30 minutes update the last row instead. */
export async function recordLessonView(lessonId: number, now = new Date()) {
  await requireSession();
  const [last] = await db().select().from(lessonViews).orderBy(desc(lessonViews.viewedAt), desc(lessonViews.id)).limit(1);
  if (last && last.lessonId === lessonId && now.getTime() - last.viewedAt.getTime() < COLLAPSE_MINUTES * 60_000) {
    await db().update(lessonViews).set({ viewedAt: now }).where(eq(lessonViews.id, last.id));
    return;
  }
  await db().insert(lessonViews).values({ lessonId, viewedAt: now });
}

export async function history(limit = 50) {
  await requireSession();
  return db()
    .select({ id: lessonViews.id, viewedAt: lessonViews.viewedAt, lessonSlug: lessons.slug, lessonTitle: lessons.title, trackTitle: tracks.title })
    .from(lessonViews)
    .innerJoin(lessons, eq(lessonViews.lessonId, lessons.id))
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(tracks, eq(modules.trackId, tracks.id))
    .orderBy(desc(lessonViews.viewedAt), desc(lessonViews.id))
    .limit(limit);
}

export async function saveReadingPosition(lessonId: number, scrollPct: number, anchor: string | null) {
  await requireSession();
  const pct = Math.min(1, Math.max(0, scrollPct));
  await db()
    .insert(lessonProgress)
    .values({ lessonId, status: "in_progress", scrollPct: pct, anchor, startedAt: new Date(), lastViewedAt: new Date() })
    .onConflictDoUpdate({ target: lessonProgress.lessonId, set: { scrollPct: pct, anchor } });
}

export async function readingPosition(lessonId: number) {
  await requireSession();
  const [row] = await db()
    .select({ scrollPct: lessonProgress.scrollPct, anchor: lessonProgress.anchor })
    .from(lessonProgress)
    .where(eq(lessonProgress.lessonId, lessonId))
    .limit(1);
  return row ?? null;
}

// ─── Statistics for revision and weak topics ─────────────────────────────────

export async function lessonStats(): Promise<LessonStats[]> {
  await requireSession();
  const rows = await db().execute<{
    lesson_id: number;
    slug: string;
    title: string;
    track_title: string;
    status: string | null;
    completed_at: string | null;
    last_viewed_at: string | null;
    best_percent: number | null;
    last_percent: number | null;
    recent_misses: number | null;
    card_lapses: number | null;
    exercise_failures: number | null;
  }>(sql`
    WITH latest_attempt AS (
      SELECT DISTINCT ON (a.quiz_id) a.quiz_id, a.score, a.total, a.created_at, q.lesson_id
      FROM quiz_attempt a JOIN quiz q ON q.id = a.quiz_id
      ORDER BY a.quiz_id, a.created_at DESC, a.id DESC
    ),
    quiz_stats AS (
      SELECT q.lesson_id,
             max(round(100.0 * a.score / nullif(a.total, 0)))::int AS best_percent
      FROM quiz_attempt a JOIN quiz q ON q.id = a.quiz_id
      GROUP BY q.lesson_id
    ),
    last_stats AS (
      SELECT lesson_id,
             sum(total - score)::int AS recent_misses,
             (array_agg(round(100.0 * score / nullif(total, 0))::int ORDER BY created_at DESC))[1] AS last_percent
      FROM latest_attempt GROUP BY lesson_id
    ),
    card_stats AS (
      SELECT lesson_id, sum(lapses)::int AS card_lapses FROM flashcard WHERE lesson_id IS NOT NULL GROUP BY lesson_id
    ),
    exercise_stats AS (
      SELECT e.lesson_id, count(*)::int AS exercise_failures
      FROM exercise e
      WHERE e.lesson_id IS NOT NULL
        AND EXISTS (SELECT 1 FROM exercise_submission s WHERE s.exercise_id = e.id AND s.status <> 'passed')
        AND NOT EXISTS (SELECT 1 FROM exercise_submission s WHERE s.exercise_id = e.id AND s.status = 'passed')
      GROUP BY e.lesson_id
    )
    SELECT l.id AS lesson_id, l.slug, l.title, t.title AS track_title,
           p.status, p.completed_at, p.last_viewed_at,
           qs.best_percent, ls.last_percent, ls.recent_misses, cs.card_lapses, es.exercise_failures
    FROM lesson l
    JOIN module m ON m.id = l.module_id
    JOIN track t ON t.id = m.track_id
    LEFT JOIN lesson_progress p ON p.lesson_id = l.id
    LEFT JOIN quiz_stats qs ON qs.lesson_id = l.id
    LEFT JOIN last_stats ls ON ls.lesson_id = l.id
    LEFT JOIN card_stats cs ON cs.lesson_id = l.id
    LEFT JOIN exercise_stats es ON es.lesson_id = l.id
    ORDER BY t.position, m.position, l.position
  `);
  return rows.map((r) => ({
    lessonId: r.lesson_id,
    slug: r.slug,
    title: r.title,
    trackTitle: r.track_title,
    status: (r.status ?? "not_started") as LessonStats["status"],
    completedAt: r.completed_at ? new Date(r.completed_at) : null,
    lastViewedAt: r.last_viewed_at ? new Date(r.last_viewed_at) : null,
    bestPercent: r.best_percent === null ? null : Number(r.best_percent),
    lastPercent: r.last_percent === null ? null : Number(r.last_percent),
    recentMisses: Number(r.recent_misses ?? 0),
    cardLapses: Number(r.card_lapses ?? 0),
    exerciseFailures: Number(r.exercise_failures ?? 0),
  }));
}
