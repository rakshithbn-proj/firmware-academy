import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import { GET } from "@/app/api/export/route";
import { exportLearnerData } from "@/lib/db/queries/export";
import * as s from "@/lib/db/schema";
import { EXPORTED_TABLES, type ExportDocument } from "@/lib/learning/export";
import { closeDb, db, freshDb } from "../support/db";
import { signOutForTest } from "../support/session";

afterAll(closeDb);
beforeEach(freshDb);

const sha = "0123456789abcdef0123456789abcdef01234567";

/** One row in every exported table, plus rows in the excluded ones that must not leak. */
async function fill() {
  const d = db();
  const [quiz] = await d.select().from(s.quizzes).where(eq(s.quizzes.source, "seed")).orderBy(s.quizzes.id).limit(1);
  const [lesson] = await d.select().from(s.lessons).where(eq(s.lessons.id, quiz.lessonId));
  const [exercise] = await d.select().from(s.exercises).orderBy(s.exercises.id).limit(1);
  const lessonId = lesson.id;
  const exerciseId = exercise.id;

  await d.insert(s.lessonProgress).values({ lessonId, status: "in_progress", scrollPct: 0.5 });
  await d.insert(s.lessonViews).values({ lessonId });
  await d.insert(s.activityDays).values({ day: "2026-03-04", xp: 10 });
  await d.insert(s.quizAttempts).values({ quizId: quiz.id, answers: [0], score: 1, total: 1 });
  await d.insert(s.flashcards).values({ lessonId, front: "f", back: "b", intervalDays: 6 });
  const [thread] = await d.insert(s.chatThreads).values({ lessonId, title: "T" }).returning();
  await d.insert(s.chatMessages).values([
    { threadId: thread.id, role: "user", content: "first" },
    { threadId: thread.id, role: "assistant", content: "second" },
  ]);
  await d.insert(s.notes).values({ lessonId, body: "my note" });
  await d.insert(s.bookmarks).values({ lessonId, label: "here" });
  await d.insert(s.exerciseSubmissions).values({ exerciseId, code: "int a;", status: "failed" });
  await d.insert(s.exerciseDrafts).values({ exerciseId, code: "int b;" });
  await d.insert(s.designSessions).values({ scenarioSlug: "battery-data-logger", durationMin: 5, answers: { requirements: "low power" } });
  const [simulation] = await d.insert(s.interviewSimulations).values({ role: "r", drillSlugs: ["register-field-macros"] }).returning();
  await d.insert(s.drillAttempts).values({ drillSlug: "register-field-macros", mode: "timed", simulationId: simulation.id });
  const [story] = await d.insert(s.stories).values({ title: "Cold start" }).returning();
  await d.insert(s.storyPractice).values({ questionId: "failure.1", storyId: story.id, seconds: 60, scores: {}, points: 0 });
  await d.insert(s.studyPlans).values({ role: "r", startedOn: "2026-03-01" });
  const pinned = { owner: "acme", repo: "firmware", sha };
  const [repo] = await d.insert(s.savedRepos).values({ ...pinned, ref: "main", readmeExcerpt: "LEAK-readme" }).returning();
  await d.insert(s.sourceLessons).values({ ...pinned, path: "a.c", startLine: 1, endLine: 2, title: "S", bodyMd: "body" });

  await d.insert(s.repoFiles).values({ repoId: repo.id, path: "LEAK-path" });
  await d.insert(s.sourceFiles).values({ ...pinned, path: "a.c", content: "LEAK-file", size: 9 });
  await d.insert(s.aiUsage).values({ feature: "LEAK-usage", model: "LEAK-model" });
  await d.insert(s.loginAttempts).values({ ip: "LEAK-ip", success: true });
  await d.insert(s.ownerCredential).values({ id: 1, passwordHash: "LEAK-password", recoveryHash: "LEAK-recovery", envHash: "LEAK-env" });
  await d.insert(s.clientMutations).values({ id: "LEAK-mutation", kind: "note", occurredAt: new Date() });
  return { lesson, exercise, quiz, story, simulation };
}

it("exports a row from every exported table, by slug, and nothing from the excluded ones", async () => {
  const { lesson, exercise, quiz, story, simulation } = await fill();
  const doc = await exportLearnerData();
  for (const section of Object.values(EXPORTED_TABLES)) expect(doc[section], section).toHaveLength(1);

  expect(doc.lessonProgress[0]).toMatchObject({ lesson: lesson.slug, status: "in_progress", scrollPct: 0.5 });
  expect(doc.quizAttempts[0]).toMatchObject({
    quiz: { lesson: lesson.slug, source: "seed", seedHash: quiz.seedHash, questions: null },
    answers: [0],
  });
  expect(doc.flashcards[0]).toMatchObject({ lesson: lesson.slug, front: "f", intervalDays: 6, dueAt: expect.any(Date) });
  expect(doc.chatThreads[0].messages.map((m) => m.content)).toEqual(["first", "second"]);
  expect(doc.exerciseSubmissions[0]).toMatchObject({ exercise: exercise.slug, code: "int a;" });
  expect(doc.exerciseDrafts[0]).toMatchObject({ exercise: exercise.slug, code: "int b;" });
  expect(doc.drillAttempts[0].simulationId).toBe(simulation.id);
  expect(doc.storyPractice[0].storyId).toBe(story.id);
  expect(doc.savedRepos).toEqual([{ owner: "acme", repo: "firmware", sha }]);

  const json = JSON.stringify(doc);
  expect(json).not.toContain("LEAK-");
  expect(json).not.toContain(JSON.stringify(lesson.contentMd).slice(1, 80));
  expect(json).not.toContain("vitest"); // the test session's user agent
});

it("serves the file as an uncached attachment", async () => {
  await fill();
  const res = await GET();
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(res.headers.get("Content-Disposition")).toMatch(/^attachment; filename="firmware-academy-\d{4}-\d{2}-\d{2}\.json"$/);
  const doc = (await res.json()) as ExportDocument;
  expect(doc).toMatchObject({ app: "firmware-academy", formatVersion: 1 });
  expect(doc.notes).toEqual([expect.objectContaining({ body: "my note" })]);
});

it("refuses without a session", async () => {
  signOutForTest();
  expect((await GET()).status).toBe(401);
  await expect(exportLearnerData()).rejects.toMatchObject({ digest: expect.stringMatching(/^NEXT_REDIRECT;.*\/login/) });
});
