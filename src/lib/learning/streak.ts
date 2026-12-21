// Streak and XP helpers. Days are ISO dates (YYYY-MM-DD) in UTC.

export const XP = { lessonCompleted: 50, cardReviewed: 2, quizTaken: 20, quizPerfectBonus: 30, exerciseSolved: 30, exerciseAttempt: 2, designSession: 40, drillAttempt: 25 } as const;

export function isoDay(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return isoDay(d);
}

/**
 * Current streak: consecutive active days ending today, or ending yesterday (today not yet
 * active doesn't break the streak until the day is over).
 */
export function currentStreak(activeDays: Iterable<string>, today: string = isoDay()): number {
  const set = new Set(activeDays);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(activeDays: Iterable<string>): number {
  const days = [...new Set(activeDays)].sort();
  let best = 0;
  let run = 0;
  let prev: string | undefined;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Last `n` days ending today, oldest first — for a mini activity strip. */
export function lastNDays(n: number, today: string = isoDay()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}
