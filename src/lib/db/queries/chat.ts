import "server-only";
import { requireSession } from "@/lib/auth/session";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "../client";
import { chatMessages, chatThreads, lessons, type ThreadSourceRecord } from "../schema";

export async function listThreads(limit = 50) {
  await requireSession();
  return db()
    .select({
      id: chatThreads.id,
      title: chatThreads.title,
      updatedAt: chatThreads.updatedAt,
      lessonTitle: lessons.title,
      lessonSlug: lessons.slug,
    })
    .from(chatThreads)
    .leftJoin(lessons, eq(chatThreads.lessonId, lessons.id))
    .orderBy(desc(chatThreads.updatedAt))
    .limit(limit);
}

export async function getThread(id: number) {
  await requireSession();
  const [thread] = await db()
    .select({ thread: chatThreads, lesson: lessons })
    .from(chatThreads)
    .leftJoin(lessons, eq(chatThreads.lessonId, lessons.id))
    .where(eq(chatThreads.id, id))
    .limit(1);
  if (!thread) return null;
  const messages = await db().select().from(chatMessages).where(eq(chatMessages.threadId, id)).orderBy(asc(chatMessages.id));
  return { ...thread.thread, lesson: thread.lesson, messages };
}

export async function createThread(title: string, lessonId?: number | null, source?: ThreadSourceRecord | null) {
  await requireSession();
  const [row] = await db()
    .insert(chatThreads)
    .values({ title: title.slice(0, 120), lessonId: lessonId ?? null, source: source ?? null })
    .returning();
  return row;
}

export async function addMessage(threadId: number, role: "user" | "assistant", content: string) {
  await requireSession();
  const [row] = await db().insert(chatMessages).values({ threadId, role, content }).returning();
  await db().update(chatThreads).set({ updatedAt: new Date() }).where(eq(chatThreads.id, threadId));
  return row;
}

export async function deleteThread(id: number) {
  await requireSession();
  await db().delete(chatThreads).where(eq(chatThreads.id, id));
}
