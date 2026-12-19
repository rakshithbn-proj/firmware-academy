import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { continueLesson, getLesson, getTrack, listTracks, overallProgress } from "@/lib/db/queries/curriculum";
import { addCards, dueCards, dueCount, reviewCard } from "@/lib/db/queries/flashcards";
import { activitySummary, markLessonCompleted, markLessonIncomplete, markLessonViewed } from "@/lib/db/queries/progress";
import { createQuiz, submitAttempt } from "@/lib/db/queries/quizzes";
import { activityDays, lessonProgress } from "@/lib/db/schema";
import { isoDay, XP } from "@/lib/learning/streak";
import { closeDb, db, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

async function lessonId(slug: string) {
  return (await getLesson(slug))!.id;
}

describe("curriculum queries", () => {
  it("lists tracks with lesson counts", async () => {
    const tracks = await listTracks();
    expect(tracks[0].slug).toBe("embedded-c");
    expect(tracks.every((t) => t.totalLessons > 0 && t.completedLessons === 0)).toBe(true);
  });

  it("returns a lesson with prev/next across module boundaries", async () => {
    const first = await getLesson("volatile-and-mmio");
    expect(first?.prev).toBeNull();
    expect(first?.next?.slug).toBe("bit-manipulation");
    const lastOfModule = await getLesson("pointers-and-memory-layout");
    expect(lastOfModule?.next?.slug).toBe("compilation-pipeline");
  });

  it("returns null for unknown slugs", async () => {
    expect(await getLesson("nope")).toBeNull();
    expect(await getTrack("nope")).toBeNull();
  });
});

describe("progress", () => {
  it("viewing marks in progress; completing awards XP once", async () => {
    const id = await lessonId("bit-manipulation");
    await markLessonViewed(id);
    expect((await getLesson("bit-manipulation"))?.status).toBe("in_progress");
    expect((await continueLesson())?.slug).toBe("bit-manipulation");

    expect(await markLessonCompleted(id)).toBe(true);
    expect(await markLessonCompleted(id)).toBe(false);
    const [day] = await db().select().from(activityDays).where(eq(activityDays.day, isoDay()));
    expect(day.xp).toBe(XP.lessonCompleted);
    expect(day.lessonsCompleted).toBe(1);
    expect((await overallProgress()).completed).toBe(1);

    // Viewing a completed lesson again must not downgrade it.
    await markLessonViewed(id);
    expect((await getLesson("bit-manipulation"))?.status).toBe("completed");

    await markLessonIncomplete(id);
    const [p] = await db().select().from(lessonProgress).where(eq(lessonProgress.lessonId, id));
    expect(p.status).toBe("in_progress");
    expect(p.completedAt).toBeNull();
  });

  it("continue suggests the first unfinished lesson when nothing is in progress", async () => {
    expect((await continueLesson())?.slug).toBe("volatile-and-mmio");
    await markLessonCompleted(await lessonId("volatile-and-mmio"));
    expect((await continueLesson())?.slug).toBe("bit-manipulation");
  });

  it("computes streaks from activity days", async () => {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 86_400_000);
    await markLessonCompleted(await lessonId("volatile-and-mmio"), yesterday);
    await markLessonCompleted(await lessonId("bit-manipulation"), today);
    const a = await activitySummary();
    expect(a.streak).toBe(2);
    expect(a.totalXp).toBe(2 * XP.lessonCompleted);
    expect(a.week).toHaveLength(7);
  });
});

describe("flashcards", () => {
  it("new cards are due; reviewing reschedules them", async () => {
    const [{ id }] = await addCards([{ front: "Q", back: "A", lessonId: await lessonId("uart-basics") }]);
    expect(await dueCount()).toBe(1);
    const due = await dueCards();
    expect(due[0].lessonTitle).toBe("UART: Asynchronous Serial");

    const next = await reviewCard(id, "good");
    expect(next?.intervalDays).toBe(1);
    expect(await dueCount()).toBe(0);
    // Due again tomorrow
    expect(await dueCount(new Date(Date.now() + 2 * 86_400_000))).toBe(1);
  });

  it("a card added at time T is due at T (no sub-millisecond clock skew vs the database)", async () => {
    const now = new Date();
    await addCards([{ front: "Q", back: "A" }], now);
    expect(await dueCount(now)).toBe(1);
    expect((await dueCards(50, now)).length).toBe(1);
  });

  it("reviewing a missing card returns null", async () => {
    expect(await reviewCard(999_999, "good")).toBeNull();
  });
});

describe("quizzes", () => {
  it("scores attempts and records activity with a perfect bonus", async () => {
    const quiz = await createQuiz(await lessonId("uart-basics"), [
      { question: "a", choices: ["x", "y"], answerIndex: 1, explanation: "" },
      { question: "b", choices: ["x", "y"], answerIndex: 0, explanation: "" },
    ]);
    const r = await submitAttempt(quiz.id, [1, 0]);
    expect(r?.score).toBe(2);
    const [day] = await db().select().from(activityDays).where(eq(activityDays.day, isoDay()));
    expect(day.xp).toBe(XP.quizTaken + XP.quizPerfectBonus);
    expect(day.quizzesTaken).toBe(1);
  });
});
