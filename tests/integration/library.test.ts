import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getLesson } from "@/lib/db/queries/curriculum";
import { getExercise, recordSubmission } from "@/lib/db/queries/exercises";
import { markLessonCompleted, markLessonViewed } from "@/lib/db/queries/progress";
import {
  addNote,
  allBookmarks,
  allNotes,
  deleteNote,
  history,
  lessonStats,
  notesForLesson,
  readingPosition,
  recordLessonView,
  saveReadingPosition,
  toggleBookmark,
  updateNote,
} from "@/lib/db/queries/library";
import { quizForLesson, submitAttempt } from "@/lib/db/queries/quizzes";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const id = async (slug: string) => (await getLesson(slug))!.id;

describe("notes", () => {
  it("creates, edits, lists and deletes lesson and general notes", async () => {
    const lessonId = await id("uart-basics");
    const n = await addNote(lessonId, "Framing errors mean wrong baud.");
    await addNote(null, "General thought");
    await updateNote(n.id, "Framing errors usually mean a baud mismatch.");
    expect((await notesForLesson(lessonId)).map((x) => x.body)).toEqual(["Framing errors usually mean a baud mismatch."]);
    const all = await allNotes();
    expect(all).toHaveLength(2);
    expect(all.find((x) => x.lessonSlug === "uart-basics")).toBeTruthy();
    await deleteNote(n.id);
    expect(await notesForLesson(lessonId)).toEqual([]);
  });
});

describe("bookmarks", () => {
  it("toggles per lesson and section", async () => {
    const lessonId = await id("uart-basics");
    expect(await toggleBookmark(lessonId, "", "UART")).toBe(true);
    expect(await toggleBookmark(lessonId, "error-flags", "Error flags")).toBe(true);
    expect(await allBookmarks()).toHaveLength(2);
    expect(await toggleBookmark(lessonId, "", "UART")).toBe(false);
    const left = await allBookmarks();
    expect(left.map((b) => b.anchor)).toEqual(["error-flags"]);
  });
});

describe("history and resume", () => {
  it("collapses repeat visits within 30 minutes and orders newest first", async () => {
    const a = await id("uart-basics");
    const b = await id("bit-manipulation");
    const t0 = new Date("2026-06-01T10:00:00Z");
    await recordLessonView(a, t0);
    await recordLessonView(a, new Date(t0.getTime() + 10 * 60_000));
    await recordLessonView(b, new Date(t0.getTime() + 20 * 60_000));
    await recordLessonView(a, new Date(t0.getTime() + 90 * 60_000));
    expect((await history()).map((h) => h.lessonSlug)).toEqual(["uart-basics", "bit-manipulation", "uart-basics"]);
  });

  it("stores and clamps the exact reading position", async () => {
    const a = await id("uart-basics");
    await markLessonViewed(a);
    await saveReadingPosition(a, 0.42, "error-flags");
    expect(await readingPosition(a)).toEqual({ scrollPct: expect.closeTo(0.42, 5), anchor: "error-flags" });
    await saveReadingPosition(a, 7, null);
    expect(await readingPosition(a)).toEqual({ scrollPct: 1, anchor: null });
  });
});

describe("lessonStats", () => {
  it("aggregates quiz misses, completion and exercise failures per lesson", async () => {
    const lessonId = await id("bit-manipulation");
    await markLessonCompleted(lessonId);
    const quiz = (await quizForLesson(lessonId))!;
    await submitAttempt(quiz.id, quiz.questions.map(() => -1));

    const ex = (await getExercise("field-insert-extract"))!;
    await recordSubmission(ex.id, "x", { status: "failed", passed: 1, total: 5, output: "" });

    const s = (await lessonStats()).find((x) => x.slug === "bit-manipulation")!;
    expect(s.status).toBe("completed");
    expect(s.completedAt).toBeInstanceOf(Date);
    expect(s.bestPercent).toBe(0);
    expect(s.lastPercent).toBe(0);
    expect(s.recentMisses).toBe(quiz.questions.length);
    expect(s.exerciseFailures).toBe(1);

    // A later pass clears the exercise failure.
    await recordSubmission(ex.id, "y", { status: "passed", passed: 5, total: 5, output: "" });
    const s2 = (await lessonStats()).find((x) => x.slug === "bit-manipulation")!;
    expect(s2.exerciseFailures).toBe(0);
  });
});
