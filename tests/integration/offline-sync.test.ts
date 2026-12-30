import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { inTransaction } from "@/lib/db/client";
import { getLesson } from "@/lib/db/queries/curriculum";
import { notesForLesson } from "@/lib/db/queries/library";
import { activitySummary } from "@/lib/db/queries/progress";
import { quizForLesson } from "@/lib/db/queries/quizzes";
import { applySyncEntry } from "@/lib/db/queries/sync";
import { activityDays, clientMutations, lessonProgress, quizAttempts } from "@/lib/db/schema";
import type { SyncEntry } from "@/lib/sync";
import { closeDb, db, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const now = new Date("2026-12-21T12:00:00Z");
const id = (n: number) => `entry${String(n).padStart(11, "0")}`;

describe("replaying offline changes", () => {
  it("applies a quiz attempt once, back-dated to when it was taken, however often it is replayed", async () => {
    const lesson = (await getLesson("gpio"))!;
    const quiz = (await quizForLesson(lesson.id))!;
    const answers = quiz.questions.map((q) => q.answerIndex);
    const entry: SyncEntry = { id: id(1), kind: "quiz", at: "2026-12-19T08:30:00Z", quizId: quiz.id, answers };

    expect(await applySyncEntry(entry, now)).toEqual({ id: id(1), status: "applied" });
    expect(await applySyncEntry(entry, now)).toEqual({ id: id(1), status: "duplicate" });
    expect(await applySyncEntry(entry, now)).toEqual({ id: id(1), status: "duplicate" });

    const attempts = await db().select().from(quizAttempts).where(eq(quizAttempts.quizId, quiz.id));
    expect(attempts).toHaveLength(1);
    expect(attempts[0].createdAt.toISOString()).toBe("2026-12-19T08:30:00.000Z");
    const [progress] = await db().select().from(lessonProgress).where(eq(lessonProgress.lessonId, lesson.id));
    expect(progress.status).toBe("completed");
    // XP lands on the day the quiz was taken, so the streak reflects offline study.
    const days = await db().select().from(activityDays);
    expect(days.map((d) => d.day)).toEqual(["2026-12-19"]);
    expect((await activitySummary("2026-12-19")).todayXp).toBeGreaterThan(0);
  });

  it("applies completion and notes, and rejects unknown lessons or quizzes without recording them", async () => {
    const lesson = (await getLesson("spi"))!;
    expect((await applySyncEntry({ id: id(2), kind: "complete", at: now.toISOString(), slug: "spi", completed: true }, now)).status).toBe("applied");
    expect((await applySyncEntry({ id: id(3), kind: "note", at: "2026-12-20T10:00:00Z", slug: "spi", body: "CPHA=1 samples on the second edge" }, now)).status).toBe("applied");
    const notes = await notesForLesson(lesson.id);
    expect(notes.map((n) => n.body)).toEqual(["CPHA=1 samples on the second edge"]);
    expect(notes[0].createdAt.toISOString()).toBe("2026-12-20T10:00:00.000Z");

    expect(await applySyncEntry({ id: id(4), kind: "note", at: now.toISOString(), slug: "no-such-lesson", body: "x" }, now)).toMatchObject({ status: "rejected", error: "lesson not found" });
    expect(await applySyncEntry({ id: id(5), kind: "quiz", at: now.toISOString(), quizId: 999999, answers: [0] }, now)).toMatchObject({ status: "rejected", error: "quiz not found" });

    const recorded = (await db().select().from(clientMutations)).map((m) => m.id).sort();
    expect(recorded).toEqual([id(2), id(3)]);
  });

  it("keeps a note written with a fast phone clock or months ago", async () => {
    for (const [n, at] of [[8, "2026-12-22T12:00:00Z"], [9, "2026-06-01T00:00:00Z"]] as const)
      expect((await applySyncEntry({ id: id(n), kind: "note", at, slug: "spi", body: `note ${n}` }, now)).status).toBe("applied");
    const notes = await notesForLesson((await getLesson("spi"))!.id);
    expect(notes.map((n) => n.body).sort()).toEqual(["note 8", "note 9"]);
    expect(notes.every((n) => n.createdAt.getTime() === now.getTime())).toBe(true);
  });

  it("rolls back the change and its record together when the transaction fails", async () => {
    const lesson = (await getLesson("i2c"))!;
    await expect(
      inTransaction(async () => {
        await db().insert(clientMutations).values({ id: id(7), kind: "complete", occurredAt: now });
        await db().insert(lessonProgress).values({ lessonId: lesson.id, status: "completed", completedAt: now });
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await db().select().from(clientMutations)).toEqual([]);
    expect(await db().select().from(lessonProgress).where(eq(lessonProgress.lessonId, lesson.id))).toEqual([]);
  });
});
