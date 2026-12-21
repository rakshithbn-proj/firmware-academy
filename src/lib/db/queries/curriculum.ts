import "server-only";
import { requireSession } from "@/lib/auth/session";
import { trackOfflinePages } from "@/lib/offline";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../client";
import { lessonProgress, lessons, modules, tracks } from "../schema";

export type ProgressStatus = "not_started" | "in_progress" | "completed";

export type LessonListItem = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  estMinutes: number;
  hasContent: boolean;
  status: ProgressStatus;
};

/** All lessons in curriculum order with progress. Small dataset (tens of rows) — one query. */
async function allLessonsOrdered() {
  return db()
    .select({
      id: lessons.id,
      slug: lessons.slug,
      title: lessons.title,
      summary: lessons.summary,
      estMinutes: lessons.estMinutes,
      hasContent: sql<boolean>`${lessons.contentMd} IS NOT NULL`,
      status: sql<ProgressStatus>`COALESCE(${lessonProgress.status}, 'not_started')`,
      lastViewedAt: lessonProgress.lastViewedAt,
      moduleId: modules.id,
      moduleSlug: modules.slug,
      moduleTitle: modules.title,
      moduleSummary: modules.summary,
      trackId: tracks.id,
      trackSlug: tracks.slug,
      trackTitle: tracks.title,
    })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(tracks, eq(modules.trackId, tracks.id))
    .leftJoin(lessonProgress, eq(lessonProgress.lessonId, lessons.id))
    .orderBy(asc(tracks.position), asc(modules.position), asc(lessons.position));
}

export type TrackSummary = {
  id: number;
  slug: string;
  title: string;
  description: string;
  icon: string;
  totalLessons: number;
  completedLessons: number;
};

export async function listTracks(): Promise<TrackSummary[]> {
  await requireSession();
  const [trackRows, lessonRows] = await Promise.all([
    db().select().from(tracks).orderBy(asc(tracks.position)),
    allLessonsOrdered(),
  ]);
  return trackRows.map((t) => {
    const ls = lessonRows.filter((l) => l.trackId === t.id);
    return {
      id: t.id,
      slug: t.slug,
      title: t.title,
      description: t.description,
      icon: t.icon,
      totalLessons: ls.length,
      completedLessons: ls.filter((l) => l.status === "completed").length,
    };
  });
}

export async function getTrack(slug: string) {
  await requireSession();
  const [track] = await db().select().from(tracks).where(eq(tracks.slug, slug)).limit(1);
  if (!track) return null;
  const lessonRows = (await allLessonsOrdered()).filter((l) => l.trackId === track.id);
  const moduleRows = await db().select().from(modules).where(eq(modules.trackId, track.id)).orderBy(asc(modules.position));
  return {
    ...track,
    modules: moduleRows.map((m) => ({
      ...m,
      lessons: lessonRows
        .filter((l) => l.moduleId === m.id)
        .map(
          (l): LessonListItem => ({
            id: l.id,
            slug: l.slug,
            title: l.title,
            summary: l.summary,
            estMinutes: l.estMinutes,
            hasContent: l.hasContent,
            status: l.status,
          }),
        ),
    })),
  };
}

export async function getLesson(slug: string) {
  await requireSession();
  const rows = await db()
    .select({ lesson: lessons, module: modules, track: tracks, progress: lessonProgress })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(tracks, eq(modules.trackId, tracks.id))
    .leftJoin(lessonProgress, eq(lessonProgress.lessonId, lessons.id))
    .where(eq(lessons.slug, slug))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const ordered = await allLessonsOrdered();
  const idx = ordered.findIndex((l) => l.id === row.lesson.id);
  const pick = (l: (typeof ordered)[number] | undefined) => (l ? { slug: l.slug, title: l.title } : null);
  return {
    ...row.lesson,
    module: row.module,
    track: row.track,
    status: (row.progress?.status ?? "not_started") as ProgressStatus,
    prev: pick(ordered[idx - 1]),
    next: pick(ordered[idx + 1]),
  };
}

export async function getLessonById(id: number) {
  await requireSession();
  const [row] = await db().select().from(lessons).where(eq(lessons.id, id)).limit(1);
  return row ?? null;
}

/** The lesson to resume: most recently viewed in-progress, else first not completed. */
export async function continueLesson() {
  await requireSession();
  const ordered = await allLessonsOrdered();
  const inProgress = ordered
    .filter((l) => l.status === "in_progress" && l.lastViewedAt)
    .sort((a, b) => b.lastViewedAt!.getTime() - a.lastViewedAt!.getTime())[0];
  const target = inProgress ?? ordered.find((l) => l.status !== "completed");
  if (!target) return null;
  return {
    slug: target.slug,
    title: target.title,
    summary: target.summary,
    trackTitle: target.trackTitle,
    moduleTitle: target.moduleTitle,
    status: target.status,
  };
}

export async function overallProgress() {
  await requireSession();
  const ordered = await allLessonsOrdered();
  return {
    total: ordered.length,
    completed: ordered.filter((l) => l.status === "completed").length,
    inProgress: ordered.filter((l) => l.status === "in_progress").length,
  };
}

/** Per-lesson authoring state for the in-app coverage matrix. */
export async function coverageRows() {
  await requireSession();
  const rows = await db()
    .select({
      trackSlug: tracks.slug,
      trackTitle: tracks.title,
      trackPos: tracks.position,
      moduleSlug: modules.slug,
      moduleTitle: modules.title,
      modulePos: modules.position,
      lessonSlug: lessons.slug,
      lessonTitle: lessons.title,
      lessonPos: lessons.position,
      contentSource: lessons.contentSource,
      hasCheck: sql<boolean>`EXISTS (SELECT 1 FROM quiz q WHERE q.lesson_id = ${lessons.id} AND q.source = 'seed')`,
      exercises: sql<number>`(SELECT count(*) FROM exercise e WHERE e.lesson_id = ${lessons.id})`.mapWith(Number),
    })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(tracks, eq(modules.trackId, tracks.id))
    .orderBy(asc(tracks.position), asc(modules.position), asc(lessons.position));
  return rows;
}

/** Per track: the URLs worth saving for offline reading (the track page and every written lesson). */
export async function offlinePages() {
  await requireSession();
  const [trackRows, lessonRows] = await Promise.all([db().select().from(tracks).orderBy(asc(tracks.position)), allLessonsOrdered()]);
  return trackRows.map((t) => {
    const ls = lessonRows.filter((l) => l.trackId === t.id);
    return {
      slug: t.slug,
      title: t.title,
      total: ls.length,
      written: ls.filter((l) => l.hasContent).length,
      pages: trackOfflinePages(t, ls),
    };
  });
}

/** Titles for a set of lesson slugs (unknown slugs are omitted). */
export async function lessonTitles(slugs: string[]): Promise<Map<string, string>> {
  await requireSession();
  if (!slugs.length) return new Map();
  const rows = await db().select({ slug: lessons.slug, title: lessons.title }).from(lessons).where(inArray(lessons.slug, slugs));
  return new Map(rows.map((r) => [r.slug, r.title]));
}
