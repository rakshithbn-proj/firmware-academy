// Interview readiness scoring: pure functions (no Next/DB imports).
//
// The score is designed so that memorising answers does not produce a high number:
// - Follow-up questions are drawn at random per attempt and carry 40 % of each attempt's score.
// - Repeating the same drill has diminishing weight, and a drill rehearsed 3+ times in 30 days is capped.
// - A category's level is earned only by a passing *timed* attempt at that level, and the level caps the
//   category score: acing foundation drills cannot make a category "senior ready".
// - Breadth counts: a category needs several distinct drills, not one drill done well.
// - Evidence decays (45-day half-life), so readiness reflects what you can do now.
// - Overconfidence costs: "Sure" answers that turn out wrong reduce the overall score.
import { CATEGORIES, LEVELS, type Category, type Drill, type Level, type Mode } from "./drills";

const DAY_MS = 86_400_000;

export const MODE_WEIGHT: Record<Mode, number> = { timed: 1, untimed: 0.5, study: 0 };
export const HALF_LIFE_DAYS = 45;
export const REPEAT_WINDOW_DAYS = 30;
export const REHEARSED_ATTEMPTS = 3;
export const REHEARSED_CAP = 0.85;
export const PASS = 0.7;
export const OVERTIME_GRACE = 1.25;
export const OVERTIME_FACTOR = 0.8;
/** Category score ceiling by the highest level passed under time pressure (null: none yet). */
export const LEVEL_CAP: Record<Level | "none", number> = {
  none: 0.45,
  foundation: 0.55,
  intermediate: 0.7,
  advanced: 0.82,
  senior: 0.95,
  staff: 1,
};
export const BREADTH_TARGET = 3;

export type AttemptEvidence = {
  drillSlug: string;
  mode: Mode;
  startedAt: Date;
  /** Seconds from start to final submission (null if unknown). */
  durationSec: number | null;
  /** Seconds allowed (main answer plus follow-ups). */
  limitSec: number;
  /** Self-assessed combined score 0–1; null until fully rated (then the attempt is ignored). */
  score: number | null;
  /** 0 guess, 1 unsure, 2 sure (null if not given). */
  confidence: number | null;
};

export function recencyWeight(at: Date, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - at.getTime()) / DAY_MS);
  return Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
}

/** Weight of one attempt before repeat discounting. */
export function attemptWeight(a: AttemptEvidence, now: Date): number {
  let w = MODE_WEIGHT[a.mode] * recencyWeight(a.startedAt, now);
  if (a.mode === "timed" && a.durationSec !== null && a.durationSec > a.limitSec * OVERTIME_GRACE) w *= OVERTIME_FACTOR;
  return w;
}

export type DrillStat = {
  slug: string;
  /** Evidence-weighted score 0–1 (null if no counted attempts). */
  score: number | null;
  /** Sum of attempt weights, capped at 1: how much the score can be trusted now. */
  evidence: number;
  attempts: number;
  /** Rated 3+ times within 30 days: probably rehearsed, score capped. */
  rehearsed: boolean;
  /** Best timed score within the last 90 days. */
  bestTimed: number | null;
  lastAt: Date | null;
};

export function drillStats(attempts: AttemptEvidence[], now: Date): Map<string, DrillStat> {
  const groups = new Map<string, AttemptEvidence[]>();
  for (const a of attempts) {
    if (a.score === null || a.startedAt > now) continue;
    const g = groups.get(a.drillSlug) ?? [];
    g.push(a);
    groups.set(a.drillSlug, g);
  }
  const out = new Map<string, DrillStat>();
  for (const [slug, list] of groups) {
    list.sort((x, y) => x.startedAt.getTime() - y.startedAt.getTime());
    let sw = 0;
    let sws = 0;
    let bestTimed: number | null = null;
    list.forEach((a, k) => {
      const earlier = list.slice(0, k).filter((b) => a.startedAt.getTime() - b.startedAt.getTime() <= REPEAT_WINDOW_DAYS * DAY_MS).length;
      const w = attemptWeight(a, now) / (1 + earlier);
      sw += w;
      sws += w * (a.score as number);
      if (a.mode === "timed" && now.getTime() - a.startedAt.getTime() <= 90 * DAY_MS) bestTimed = Math.max(bestTimed ?? 0, a.score as number);
    });
    const recent = list.filter((a) => now.getTime() - a.startedAt.getTime() <= REPEAT_WINDOW_DAYS * DAY_MS && a.mode !== "study").length;
    const rehearsed = recent >= REHEARSED_ATTEMPTS;
    let score = sw > 0 ? sws / sw : null;
    if (score !== null && rehearsed) score = Math.min(score, REHEARSED_CAP);
    if (bestTimed !== null && rehearsed) bestTimed = Math.min(bestTimed, REHEARSED_CAP);
    out.set(slug, { slug, score, evidence: Math.min(1, sw), attempts: list.length, rehearsed, bestTimed, lastAt: list[list.length - 1].startedAt });
  }
  return out;
}

export type CategoryReadiness = {
  category: Category;
  /** 0–100. */
  score: number;
  /** Highest level with a passing timed attempt (≥ 70 %) on a drill at that level. */
  levelReached: Level | null;
  /** Distinct drills with meaningful evidence. */
  attempted: number;
  total: number;
};

export function categoryReadiness(category: Category, bank: Drill[], stats: Map<string, DrillStat>): CategoryReadiness {
  const inCat = bank.filter((d) => d.category === category);
  let sw = 0;
  let sws = 0;
  let attempted = 0;
  let levelIdx = -1;
  for (const d of inCat) {
    const s = stats.get(d.slug);
    if (!s || s.score === null || s.evidence <= 0) continue;
    sw += s.evidence;
    sws += s.evidence * s.score;
    if (s.evidence >= 0.25) attempted += 1;
    if (s.bestTimed !== null && s.bestTimed >= PASS && s.score >= PASS) levelIdx = Math.max(levelIdx, LEVELS.indexOf(d.level));
  }
  const levelReached = levelIdx >= 0 ? LEVELS[levelIdx] : null;
  if (sw === 0) return { category, score: 0, levelReached: null, attempted: 0, total: inCat.length };
  const mean = sws / sw;
  const cap = LEVEL_CAP[levelReached ?? "none"];
  const breadth = Math.min(1, attempted / Math.min(BREADTH_TARGET, inCat.length || 1));
  // Thin evidence (old or untimed only) pulls the score towards zero rather than trusting it fully.
  const trust = Math.min(1, sw / Math.min(BREADTH_TARGET, inCat.length || 1));
  const score = Math.min(mean, cap) * (0.5 + 0.5 * breadth) * (0.6 + 0.4 * trust);
  return { category, score: Math.round(100 * score), levelReached, attempted, total: inCat.length };
}

// ─── Confidence calibration ──────────────────────────────────────────────────

export type AnswerEvidence = { correct: boolean; /** 0 guess, 1 unsure, 2 sure */ confidence: number; at: Date };

export type Calibration = {
  answers: number;
  sure: number;
  /** Fraction of "Sure" answers that were right (null with no sure answers). */
  sureAccuracy: number | null;
  /** Fraction of "Guess" answers that were right. */
  guessAccuracy: number | null;
  /** Multiplier applied to role readiness: 1 when well calibrated, down to 0.7 when often confidently wrong. */
  multiplier: number;
  /** Confidence-weighted knowledge score 0–100 (null with no answers). */
  knowledge: number | null;
};

export const MIN_SURE_FOR_PENALTY = 10;

/** Points per answer: sure-right 1, unsure-right 0.5, guess-right 0.2, sure-wrong −0.5, other wrong 0. */
export function answerPoints(a: { correct: boolean; confidence: number }): number {
  if (a.correct) return a.confidence >= 2 ? 1 : a.confidence === 1 ? 0.5 : 0.2;
  return a.confidence >= 2 ? -0.5 : 0;
}

/**
 * Quiz answers and drill attempts both feed calibration. A drill attempt counts as "right" when its
 * score passes (≥ 70 %).
 */
export function calibration(answers: AnswerEvidence[], now: Date): Calibration {
  const recent = answers.filter((a) => a.at <= now && now.getTime() - a.at.getTime() <= 180 * DAY_MS);
  const sure = recent.filter((a) => a.confidence >= 2);
  const guess = recent.filter((a) => a.confidence === 0);
  const acc = (xs: AnswerEvidence[]) => (xs.length ? xs.filter((a) => a.correct).length / xs.length : null);
  const sureAccuracy = acc(sure);
  let multiplier = 1;
  if (sure.length >= MIN_SURE_FOR_PENALTY && sureAccuracy !== null) {
    const confidentWrong = 1 - sureAccuracy;
    multiplier = 1 - Math.min(0.3, Math.max(0, confidentWrong - 0.1));
  }
  let knowledge: number | null = null;
  if (recent.length) {
    let w = 0;
    let s = 0;
    for (const a of recent) {
      const r = recencyWeight(a.at, now);
      w += r;
      s += r * answerPoints(a);
    }
    knowledge = Math.round(100 * Math.max(0, Math.min(1, s / w)));
  }
  return { answers: recent.length, sure: sure.length, sureAccuracy, guessAccuracy: acc(guess), multiplier, knowledge };
}

// ─── Roles ───────────────────────────────────────────────────────────────────

export type Role = {
  slug: string;
  title: string;
  /** Typical employers, for orientation only. */
  examples: string;
  /** Interview emphasis by category: 0 not assessed, 1 sometimes, 2 usually, 3 core. */
  weights: Record<Category, number>;
};

const w = (o: Partial<Record<Category, number>>): Record<Category, number> =>
  Object.fromEntries(CATEGORIES.map((c) => [c, o[c] ?? 0])) as Record<Category, number>;

// Weights follow docs/role-skill-matrix.md, which cites the job postings behind them.
export const ROLES: Role[] = [
  {
    slug: "gpu-firmware",
    title: "GPU firmware / kernel driver engineer",
    examples: "NVIDIA, AMD, Intel, Arm (Mali), Qualcomm (Adreno)",
    weights: w({ gpu: 3, "linux-drivers": 3, multithreading: 2, architecture: 2, coding: 2, debugging: 2, "memory-debugging": 2, dsa: 1, "system-design": 1, behavioural: 1 }),
  },
  {
    slug: "linux-bsp",
    title: "Embedded Linux / BSP engineer",
    examples: "Qualcomm, NXP, TI, Broadcom, robotics and automotive Tier 1s",
    weights: w({ "linux-drivers": 3, debugging: 2, architecture: 2, multithreading: 2, "memory-debugging": 2, coding: 2, dsa: 1, "system-design": 1, behavioural: 1 }),
  },
  {
    slug: "soc-firmware",
    title: "SoC / platform firmware engineer",
    examples: "Arm, Intel, AMD, Broadcom, Qualcomm, NVIDIA (boot, power, security firmware)",
    weights: w({ architecture: 3, coding: 3, debugging: 2, multithreading: 2, "memory-debugging": 2, "linux-drivers": 1, dsa: 1, "system-design": 1, behavioural: 1 }),
  },
  {
    slug: "safety-critical",
    title: "Safety-critical / real-time embedded engineer",
    examples: "Avionics, automotive (ISO 26262), rail, medical, industrial",
    weights: w({ "rt-scheduling": 3, "safety-review": 3, coding: 2, "system-design": 2, debugging: 2, multithreading: 1, architecture: 1, "memory-debugging": 1, behavioural: 1 }),
  },
  {
    slug: "robotics-autonomy",
    title: "Robotics / autonomy embedded systems engineer",
    examples: "Robotics, ADAS and autonomy compute teams (NVIDIA Jetson/DRIVE, Qualcomm, Tier 1s)",
    weights: w({ "system-design": 3, "rt-scheduling": 2, multithreading: 2, coding: 2, dsa: 2, debugging: 2, gpu: 1, "linux-drivers": 1, "safety-review": 1, behavioural: 1 }),
  },
];

export function getRole(slug: string | undefined): Role {
  return ROLES.find((r) => r.slug === slug) ?? ROLES[0];
}

export type Verdict = "not-yet" | "developing" | "close" | "ready";
export const VERDICT_TITLES: Record<Verdict, string> = {
  "not-yet": "Not yet",
  developing: "Developing",
  close: "Close",
  ready: "Interview ready",
};

export type RoleReadiness = {
  role: Role;
  /** 0–100 after the calibration multiplier. */
  score: number;
  verdict: Verdict;
  /** Why the verdict is not higher, in plain words. */
  blockers: string[];
  /** Highest-impact categories to work on next. */
  gaps: { category: Category; score: number; weight: number }[];
};

export function roleReadiness(role: Role, cats: CategoryReadiness[], cal: Calibration): RoleReadiness {
  let sw = 0;
  let s = 0;
  for (const c of cats) {
    const wt = role.weights[c.category];
    sw += wt;
    s += wt * c.score;
  }
  const raw = sw ? s / sw : 0;
  const score = Math.round(raw * cal.multiplier);
  const core = cats.filter((c) => role.weights[c.category] >= 3);
  const blockers: string[] = [];
  const seniorIdx = LEVELS.indexOf("senior");
  for (const c of core) {
    const idx = c.levelReached ? LEVELS.indexOf(c.levelReached) : -1;
    if (idx < seniorIdx) blockers.push(`No passing timed senior-level drill yet in a core area (${c.category}).`);
  }
  if (cal.multiplier < 1) blockers.push(`Overconfidence: only ${Math.round(100 * (cal.sureAccuracy ?? 0))} % of "Sure" answers were right.`);
  let verdict: Verdict = score >= 75 ? "ready" : score >= 60 ? "close" : score >= 40 ? "developing" : "not-yet";
  if (verdict === "ready" && blockers.length) verdict = "close";
  const gaps = cats
    .filter((c) => role.weights[c.category] > 0)
    .map((c) => ({ category: c.category, score: c.score, weight: role.weights[c.category] }))
    .sort((a, b) => b.weight * (100 - b.score) - a.weight * (100 - a.score))
    .slice(0, 3);
  return { role, score, verdict, blockers, gaps };
}

/** Everything the overview page needs, from raw evidence. */
export function readinessReport(bank: Drill[], attempts: AttemptEvidence[], answers: AnswerEvidence[], role: Role, now: Date) {
  const stats = drillStats(attempts, now);
  const categories = CATEGORIES.map((c) => categoryReadiness(c, bank, stats));
  const cal = calibration(answers, now);
  return { stats, categories, calibration: cal, role: roleReadiness(role, categories, cal) };
}

// ─── Mock interview loops ────────────────────────────────────────────────────

export const SIMULATION_SIZE = 4;

/**
 * Choose drills for a mock loop: weighted towards the role's core categories, preferring drills not
 * seen recently and at advanced level or above, never two from one category. `rand` is injectable.
 */
export function pickSimulation(role: Role, bank: Drill[], stats: Map<string, DrillStat>, now: Date, rand: () => number = Math.random): string[] {
  const candidates = bank.filter((d) => role.weights[d.category] > 0 && d.category !== "behavioural");
  const scored = candidates.map((d) => {
    const s = stats.get(d.slug);
    const daysSince = s?.lastAt ? (now.getTime() - s.lastAt.getTime()) / DAY_MS : 365;
    const freshness = Math.min(1, daysSince / 30);
    const levelBoost = LEVELS.indexOf(d.level) >= LEVELS.indexOf("advanced") ? 1 : 0.4;
    const weakness = s?.score != null ? 1 - s.score : 0.8;
    return { d, key: role.weights[d.category] * levelBoost * (0.4 + 0.6 * freshness) * (0.5 + weakness) * (0.5 + rand()) };
  });
  scored.sort((a, b) => b.key - a.key);
  const picked: Drill[] = [];
  const used = new Set<Category>();
  for (const { d } of scored) {
    if (used.has(d.category)) continue;
    picked.push(d);
    used.add(d.category);
    if (picked.length === SIMULATION_SIZE - 1) break;
  }
  // Every real loop has a behavioural round.
  const beh = bank.filter((d) => d.category === "behavioural");
  if (beh.length) picked.push(beh[Math.floor(rand() * beh.length)]);
  return picked.map((d) => d.slug);
}
