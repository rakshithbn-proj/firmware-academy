import "server-only";
import { requireSession } from "@/lib/auth/session";
import { desc, eq } from "drizzle-orm";
import type { Citation, Excerpt } from "@/lib/github/source";
import { db } from "../client";
import { sourceLessons } from "../schema";

export async function createSourceLesson(v: {
  owner: string;
  repo: string;
  sha: string;
  path: string;
  startLine: number;
  endLine: number;
  moreExcerpts?: Excerpt[];
  title: string;
  bodyMd: string;
  citations: Citation[];
  origin: "ai" | "manual";
}) {
  await requireSession();
  const [row] = await db().insert(sourceLessons).values(v).returning({ id: sourceLessons.id });
  return row.id;
}

export async function listSourceLessons(limit = 100) {
  await requireSession();
  return db()
    .select({
      id: sourceLessons.id,
      owner: sourceLessons.owner,
      repo: sourceLessons.repo,
      path: sourceLessons.path,
      startLine: sourceLessons.startLine,
      endLine: sourceLessons.endLine,
      moreExcerpts: sourceLessons.moreExcerpts,
      title: sourceLessons.title,
      origin: sourceLessons.origin,
      createdAt: sourceLessons.createdAt,
    })
    .from(sourceLessons)
    .orderBy(desc(sourceLessons.createdAt), desc(sourceLessons.id))
    .limit(limit);
}

export async function getSourceLesson(id: number) {
  await requireSession();
  const [row] = await db().select().from(sourceLessons).where(eq(sourceLessons.id, id)).limit(1);
  return row ?? null;
}

export async function deleteSourceLesson(id: number) {
  await requireSession();
  await db().delete(sourceLessons).where(eq(sourceLessons.id, id));
}
