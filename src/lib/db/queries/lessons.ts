import "server-only";
import { requireSession } from "@/lib/auth/session";
import { eq, isNotNull } from "drizzle-orm";
import { db } from "../client";
import { lessons } from "../schema";

export async function saveGeneratedContent(lessonId: number, contentMd: string, now = new Date()) {
  await requireSession();
  await db().update(lessons).set({ contentMd, contentSource: "ai", contentGeneratedAt: now }).where(eq(lessons.id, lessonId));
}

/** Every lesson with a body (hand-written or AI-written), for local search. */
export async function searchCorpus() {
  await requireSession();
  const rows = await db()
    .select({
      lessonSlug: lessons.slug,
      lessonTitle: lessons.title,
      contentMd: lessons.contentMd,
      contentSource: lessons.contentSource,
    })
    .from(lessons)
    .where(isNotNull(lessons.contentMd));
  return rows.map((r) => ({ ...r, contentMd: r.contentMd ?? "" }));
}
