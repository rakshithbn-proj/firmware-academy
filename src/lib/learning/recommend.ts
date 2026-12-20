// Revision scheduling and weak-topic detection. Pure functions over per-lesson statistics.
import { PASS_PERCENT } from "./quiz";

const DAY = 24 * 60 * 60 * 1000;

/** Days after completion at which a lesson should be revisited (expanding intervals). */
export const REVISION_STEPS_DAYS = [3, 10, 30, 90];

export type LessonStats = {
  lessonId: number;
  slug: string;
  title: string;
  trackTitle: string;
  status: "not_started" | "in_progress" | "completed";
  completedAt: Date | null;
  lastViewedAt: Date | null;
  /** Best quiz percentage on any quiz of the lesson, or null if never attempted. */
  bestPercent: number | null;
  /** Latest quiz attempt percentage, or null. */
  lastPercent: number | null;
  /** Questions answered wrongly across the most recent attempt of each quiz. */
  recentMisses: number;
  /** Lapses (cards forgotten) across the lesson's flashcards. */
  cardLapses: number;
  /** Failed exercise submissions with no later pass. */
  exerciseFailures: number;
};

export type RevisionItem = { slug: string; title: string; trackTitle: string; reason: string; overdueDays: number };

/**
 * A completed lesson is due for revision when the time since it was last opened exceeds the next
 * step in REVISION_STEPS_DAYS (the step grows with how long ago it was completed), or when its
 * latest quiz score dropped below the pass mark.
 */
export function revisionQueue(stats: LessonStats[], now = new Date(), limit = 5): RevisionItem[] {
  const items: RevisionItem[] = [];
  for (const s of stats) {
    if (s.status !== "completed") continue;
    if (s.lastPercent !== null && s.lastPercent < PASS_PERCENT) {
      items.push({ slug: s.slug, title: s.title, trackTitle: s.trackTitle, reason: `Last quiz ${s.lastPercent}% — below the ${PASS_PERCENT}% pass mark`, overdueDays: 999 });
      continue;
    }
    const completed = s.completedAt ?? s.lastViewedAt;
    const seen = s.lastViewedAt ?? s.completedAt;
    if (!completed || !seen) continue;
    const sinceCompletion = (now.getTime() - completed.getTime()) / DAY;
    const sinceSeen = (now.getTime() - seen.getTime()) / DAY;
    // Step: the largest interval already passed since completion decides how long a gap is fine.
    const passed = REVISION_STEPS_DAYS.filter((d) => sinceCompletion >= d);
    if (!passed.length) continue;
    const step = passed[passed.length - 1];
    if (sinceSeen >= step) {
      items.push({
        slug: s.slug,
        title: s.title,
        trackTitle: s.trackTitle,
        reason: `Completed ${Math.floor(sinceCompletion)} days ago, last opened ${Math.floor(sinceSeen)} days ago`,
        overdueDays: Math.floor(sinceSeen - step),
      });
    }
  }
  return items.sort((a, b) => b.overdueDays - a.overdueDays).slice(0, limit);
}

export type WeakTopic = { slug: string; title: string; trackTitle: string; score: number; reasons: string[] };

/**
 * Lessons where the evidence says understanding is shaky: recent quiz misses, a best score below
 * the pass mark, forgotten flashcards and failing exercises. Each signal is explained.
 */
export function weakTopics(stats: LessonStats[], limit = 5): WeakTopic[] {
  const out: WeakTopic[] = [];
  for (const s of stats) {
    const reasons: string[] = [];
    let score = 0;
    if (s.bestPercent !== null && s.bestPercent < PASS_PERCENT) {
      score += (PASS_PERCENT - s.bestPercent) / 10;
      reasons.push(`best quiz score ${s.bestPercent}%`);
    }
    if (s.recentMisses > 0) {
      score += s.recentMisses;
      reasons.push(`${s.recentMisses} question${s.recentMisses === 1 ? "" : "s"} missed in recent quizzes`);
    }
    if (s.cardLapses > 0) {
      score += s.cardLapses * 1.5;
      reasons.push(`${s.cardLapses} forgotten flashcard${s.cardLapses === 1 ? "" : "s"}`);
    }
    if (s.exerciseFailures > 0) {
      score += s.exerciseFailures;
      reasons.push(`${s.exerciseFailures} unsolved exercise${s.exerciseFailures === 1 ? "" : "s"}`);
    }
    if (score > 0) out.push({ slug: s.slug, title: s.title, trackTitle: s.trackTitle, score: Math.round(score * 10) / 10, reasons });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
