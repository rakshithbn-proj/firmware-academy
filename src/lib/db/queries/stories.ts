import "server-only";
import { desc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { CRITERIA, getQuestion, pickQuestion, type StoryFields } from "@/lib/learning/stories";
import { db } from "../client";
import { stories, storyPractice } from "../schema";

export async function createStory(competencies: StoryFields["competencies"] = []) {
  await requireSession();
  const [row] = await db().insert(stories).values({ competencies }).returning({ id: stories.id });
  return row.id;
}

export async function listStories() {
  await requireSession();
  return db().select().from(stories).orderBy(desc(stories.updatedAt), desc(stories.id));
}

export async function getStory(id: number) {
  await requireSession();
  const [row] = await db().select().from(stories).where(eq(stories.id, id)).limit(1);
  return row ?? null;
}

export async function saveStory(id: number, fields: StoryFields) {
  await requireSession();
  const rows = await db().update(stories).set(fields).where(eq(stories.id, id)).returning({ id: stories.id });
  return rows.length > 0;
}

/** Practice results stay (the question was still answered); they just no longer name a story. */
export async function deleteStory(id: number) {
  await requireSession();
  await db().delete(stories).where(eq(stories.id, id));
}

export async function nextQuestion(competency?: string) {
  await requireSession();
  const rows = await db().select({ q: storyPractice.questionId }).from(storyPractice);
  return pickQuestion(
    rows.map((r) => r.q),
    competency,
  );
}

/** Save one rehearsal. Every criterion must be rated; returns the points, or null if the input is incomplete. */
export async function savePractice(p: { questionId: string; storyId: number | null; seconds: number; scores: Record<string, number> }) {
  await requireSession();
  if (!getQuestion(p.questionId) || CRITERIA.some((c) => ![0, 1, 2].includes(p.scores[c.id]))) return null;
  if (p.storyId !== null && !(await getStory(p.storyId))) return null;
  const scores = Object.fromEntries(CRITERIA.map((c) => [c.id, p.scores[c.id]]));
  const points = Object.values(scores).reduce((a, b) => a + b, 0);
  await db().insert(storyPractice).values({ questionId: p.questionId, storyId: p.storyId, seconds: p.seconds, scores, points });
  return points;
}

export async function practiceHistory(limit = 10) {
  await requireSession();
  const rows = await db()
    .select({
      id: storyPractice.id,
      questionId: storyPractice.questionId,
      points: storyPractice.points,
      seconds: storyPractice.seconds,
      at: storyPractice.createdAt,
      story: stories.title,
    })
    .from(storyPractice)
    .leftJoin(stories, eq(storyPractice.storyId, stories.id))
    .orderBy(desc(storyPractice.createdAt), desc(storyPractice.id))
    .limit(limit);
  return rows.flatMap((r) => {
    const q = getQuestion(r.questionId);
    return q ? [{ ...r, question: q.text }] : [];
  });
}
