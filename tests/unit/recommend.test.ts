import { describe, expect, it } from "vitest";
import { type LessonStats, revisionQueue, weakTopics } from "@/lib/learning/recommend";

const NOW = new Date("2026-06-01T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

function stats(over: Partial<LessonStats>): LessonStats {
  return {
    lessonId: 1,
    slug: "l",
    title: "Lesson",
    trackTitle: "Track",
    status: "completed",
    completedAt: daysAgo(1),
    lastViewedAt: daysAgo(1),
    bestPercent: null,
    lastPercent: null,
    recentMisses: 0,
    cardLapses: 0,
    exerciseFailures: 0,
    ...over,
  };
}

describe("revisionQueue", () => {
  it("ignores lessons that are not completed or were completed recently", () => {
    expect(revisionQueue([stats({ status: "in_progress", completedAt: null, lastViewedAt: daysAgo(100) })], NOW)).toEqual([]);
    expect(revisionQueue([stats({ completedAt: daysAgo(2), lastViewedAt: daysAgo(2) })], NOW)).toEqual([]);
  });

  it("uses expanding intervals: a recent visit resets the clock", () => {
    // Completed 12 days ago: step is 10 days. Seen 11 days ago → due; seen 4 days ago → not due.
    expect(revisionQueue([stats({ completedAt: daysAgo(12), lastViewedAt: daysAgo(11) })], NOW)).toHaveLength(1);
    expect(revisionQueue([stats({ completedAt: daysAgo(12), lastViewedAt: daysAgo(4) })], NOW)).toEqual([]);
    // Completed 40 days ago: step is 30 days, so a 20-day gap is fine.
    expect(revisionQueue([stats({ completedAt: daysAgo(40), lastViewedAt: daysAgo(20) })], NOW)).toEqual([]);
  });

  it("puts a failed latest quiz first and sorts by overdue days", () => {
    const q = revisionQueue(
      [
        stats({ slug: "a", completedAt: daysAgo(5), lastViewedAt: daysAgo(4) }),
        stats({ slug: "b", completedAt: daysAgo(100), lastViewedAt: daysAgo(100) }),
        stats({ slug: "c", lastPercent: 40 }),
      ],
      NOW,
    );
    expect(q.map((i) => i.slug)).toEqual(["c", "b", "a"]);
    expect(q[0].reason).toContain("40%");
  });

  it("respects the limit", () => {
    const many = Array.from({ length: 8 }, (_, i) => stats({ slug: `s${i}`, lastPercent: 10 }));
    expect(revisionQueue(many, NOW, 3)).toHaveLength(3);
  });
});

describe("weakTopics", () => {
  it("returns nothing without evidence", () => {
    expect(weakTopics([stats({ bestPercent: 100 })])).toEqual([]);
  });

  it("combines and explains signals, strongest first", () => {
    const w = weakTopics([
      stats({ slug: "mild", recentMisses: 1 }),
      stats({ slug: "bad", bestPercent: 20, recentMisses: 3, cardLapses: 2, exerciseFailures: 1 }),
    ]);
    expect(w.map((t) => t.slug)).toEqual(["bad", "mild"]);
    expect(w[0].reasons).toEqual([
      "best quiz score 20%",
      "3 questions missed in recent quizzes",
      "2 forgotten flashcards",
      "1 unsolved exercise",
    ]);
    expect(w[0].score).toBe(6 + 3 + 3 + 1);
    expect(w[1].reasons).toEqual(["1 question missed in recent quizzes"]);
  });
});
