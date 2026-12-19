import "server-only";
import { eq } from "drizzle-orm";
import { db } from "../client";
import { lessons } from "../schema";

export async function saveGeneratedContent(lessonId: number, contentMd: string, now = new Date()) {
  await db()
    .update(lessons)
    .set({ contentMd, contentSource: "ai", contentGeneratedAt: now })
    .where(eq(lessons.id, lessonId));
}
