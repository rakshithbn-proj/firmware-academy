import "server-only";
import { requireSession } from "@/lib/auth/session";
import { and, asc, count, eq, lte } from "drizzle-orm";
import { schedule, type Grade } from "@/lib/learning/srs";
import { XP } from "@/lib/learning/streak";
import { db } from "../client";
import { flashcards, lessons } from "../schema";
import { recordActivity } from "./progress";

export async function dueCards(limit = 50, now = new Date()) {
  await requireSession();
  return db()
    .select({
      id: flashcards.id,
      front: flashcards.front,
      back: flashcards.back,
      ease: flashcards.ease,
      intervalDays: flashcards.intervalDays,
      repetitions: flashcards.repetitions,
      lapses: flashcards.lapses,
      lessonTitle: lessons.title,
      lessonSlug: lessons.slug,
    })
    .from(flashcards)
    .leftJoin(lessons, eq(flashcards.lessonId, lessons.id))
    .where(and(eq(flashcards.suspended, false), lte(flashcards.dueAt, now)))
    .orderBy(asc(flashcards.dueAt))
    .limit(limit);
}

export async function dueCount(now = new Date()) {
  await requireSession();
  const [row] = await db()
    .select({ n: count() })
    .from(flashcards)
    .where(and(eq(flashcards.suspended, false), lte(flashcards.dueAt, now)));
  return row?.n ?? 0;
}

export async function totalCards() {
  await requireSession();
  const [row] = await db().select({ n: count() }).from(flashcards);
  return row?.n ?? 0;
}

export async function cardsForLesson(lessonId: number) {
  await requireSession();
  return db().select().from(flashcards).where(eq(flashcards.lessonId, lessonId)).orderBy(asc(flashcards.id));
}

export async function addCards(cards: { front: string; back: string; lessonId?: number | null }[], now = new Date()) {
  await requireSession();
  if (!cards.length) return [];
  // dueAt comes from the app clock, not the DB default now(): Postgres keeps microseconds while JS
  // Dates have milliseconds, so a DB-stamped card could look due slightly in the future.
  return db()
    .insert(flashcards)
    .values(cards.map((c) => ({ front: c.front, back: c.back, lessonId: c.lessonId ?? null, dueAt: now })))
    .returning({ id: flashcards.id });
}

export async function reviewCard(id: number, grade: Grade, now = new Date()) {
  await requireSession();
  const [card] = await db().select().from(flashcards).where(eq(flashcards.id, id)).limit(1);
  if (!card) return null;
  const next = schedule(card, grade, now);
  await db()
    .update(flashcards)
    .set({ ...next, lastReviewedAt: now })
    .where(eq(flashcards.id, id));
  await recordActivity({ xp: XP.cardReviewed, cardsReviewed: 1 }, now);
  return next;
}

export async function deleteCard(id: number) {
  await requireSession();
  await db().delete(flashcards).where(eq(flashcards.id, id));
}
