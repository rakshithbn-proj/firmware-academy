// SM-2 spaced-repetition scheduling (SuperMemo 2, with Anki-style 4-button grades).

export type Grade = "again" | "hard" | "good" | "easy";
export const GRADES: Grade[] = ["again", "hard", "good", "easy"];

export type CardState = {
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
};

export type Scheduled = CardState & { dueAt: Date };

const MIN_EASE = 1.3;
const MAX_INTERVAL_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;
const AGAIN_DELAY_MS = 10 * 60 * 1000; // relearn in 10 minutes

/** SM-2 quality (0–5) for each button. */
const QUALITY: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 };

export function schedule(card: CardState, grade: Grade, now: Date = new Date()): Scheduled {
  const q = QUALITY[grade];
  // SM-2 ease update: EF' = EF + (0.1 - (5-q)(0.08 + (5-q)0.02))
  const ease = Math.max(MIN_EASE, round2(card.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))));

  if (grade === "again") {
    return {
      ease,
      intervalDays: 0,
      repetitions: 0,
      lapses: card.lapses + 1,
      dueAt: new Date(now.getTime() + AGAIN_DELAY_MS),
    };
  }

  const repetitions = card.repetitions + 1;
  let intervalDays: number;
  if (repetitions === 1) {
    intervalDays = grade === "easy" ? 3 : 1;
  } else if (repetitions === 2) {
    intervalDays = grade === "hard" ? 3 : grade === "easy" ? 8 : 6;
  } else {
    const factor = grade === "hard" ? 1.2 : grade === "easy" ? ease * 1.3 : ease;
    intervalDays = Math.max(card.intervalDays + 1, Math.round(card.intervalDays * factor));
  }
  intervalDays = Math.min(MAX_INTERVAL_DAYS, intervalDays);

  return { ease, intervalDays, repetitions, lapses: card.lapses, dueAt: new Date(now.getTime() + intervalDays * DAY_MS) };
}

/** Human label for the interval a grade would produce, e.g. "10m", "1d", "2mo". */
export function previewInterval(card: CardState, grade: Grade, now: Date = new Date()): string {
  const ms = schedule(card, grade, now).dueAt.getTime() - now.getTime();
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes}m`;
  const days = Math.round(ms / DAY_MS);
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Math.round(days / 365)}y`;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
