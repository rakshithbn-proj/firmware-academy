import "server-only";
import { requireSession } from "@/lib/auth/session";
import { desc, eq, sql } from "drizzle-orm";
import { currentStreak, isoDay, lastNDays, longestStreak, XP } from "@/lib/learning/streak";
import { db } from "../client";
import { activityDays, lessonProgress } from "../schema";
import { recordLessonView } from "./library";

type ActivityDelta = { xp?: number; lessonsCompleted?: number; cardsReviewed?: number; quizzesTaken?: number };

export async function recordActivity(delta: ActivityDelta, now = new Date()) {
  await requireSession();
  const day = isoDay(now);
  const v = { xp: 0, lessonsCompleted: 0, cardsReviewed: 0, quizzesTaken: 0, ...delta };
  await db()
    .insert(activityDays)
    .values({ day, ...v })
    .onConflictDoUpdate({
      target: activityDays.day,
      set: {
        xp: sql`${activityDays.xp} + ${v.xp}`,
        lessonsCompleted: sql`${activityDays.lessonsCompleted} + ${v.lessonsCompleted}`,
        cardsReviewed: sql`${activityDays.cardsReviewed} + ${v.cardsReviewed}`,
        quizzesTaken: sql`${activityDays.quizzesTaken} + ${v.quizzesTaken}`,
      },
    });
}

/** Opening a lesson marks it in progress (never downgrades a completed lesson) and logs history. */
export async function markLessonViewed(lessonId: number, now = new Date()) {
  await requireSession();
  await recordLessonView(lessonId, now);
  await db()
    .insert(lessonProgress)
    .values({ lessonId, status: "in_progress", startedAt: now, lastViewedAt: now })
    .onConflictDoUpdate({
      target: lessonProgress.lessonId,
      set: {
        lastViewedAt: now,
        status: sql`CASE WHEN ${lessonProgress.status} = 'not_started' THEN 'in_progress'::progress_status ELSE ${lessonProgress.status} END`,
        startedAt: sql`COALESCE(${lessonProgress.startedAt}, ${now.toISOString()}::timestamptz)`,
      },
    });
}

/** Returns true if this call newly completed the lesson (XP awarded once). */
export async function markLessonCompleted(lessonId: number, now = new Date()): Promise<boolean> {
  await requireSession();
  const [existing] = await db().select().from(lessonProgress).where(eq(lessonProgress.lessonId, lessonId)).limit(1);
  if (existing?.status === "completed") return false;
  await db()
    .insert(lessonProgress)
    .values({ lessonId, status: "completed", startedAt: now, completedAt: now, lastViewedAt: now })
    .onConflictDoUpdate({
      target: lessonProgress.lessonId,
      set: { status: "completed", completedAt: now, lastViewedAt: now },
    });
  await recordActivity({ xp: XP.lessonCompleted, lessonsCompleted: 1 }, now);
  return true;
}

export async function markLessonIncomplete(lessonId: number) {
  await requireSession();
  await db()
    .update(lessonProgress)
    .set({ status: "in_progress", completedAt: null })
    .where(eq(lessonProgress.lessonId, lessonId));
}

export async function activitySummary(today = isoDay()) {
  await requireSession();
  const rows = await db().select().from(activityDays).orderBy(desc(activityDays.day)).limit(400);
  const active = rows.filter((r) => r.xp > 0).map((r) => r.day);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return {
    streak: currentStreak(active, today),
    longest: longestStreak(active),
    totalXp: rows.reduce((s, r) => s + r.xp, 0),
    todayXp: byDay.get(today)?.xp ?? 0,
    week: lastNDays(7, today).map((d) => ({ day: d, xp: byDay.get(d)?.xp ?? 0 })),
  };
}
