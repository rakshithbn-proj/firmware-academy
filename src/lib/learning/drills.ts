// Interview readiness drills: types and pure helpers (no Next/DB imports). The bank is in drill-bank.ts.

export const CATEGORIES = [
  "coding",
  "dsa",
  "memory-debugging",
  "linux-drivers",
  "multithreading",
  "architecture",
  "gpu",
  "rt-scheduling",
  "system-design",
  "safety-review",
  "debugging",
  "behavioural",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_TITLES: Record<Category, string> = {
  coding: "C/C++ coding",
  dsa: "Data structures and algorithms",
  "memory-debugging": "Memory debugging",
  "linux-drivers": "Linux drivers",
  multithreading: "Multithreading and memory ordering",
  architecture: "CPU and SoC architecture",
  gpu: "GPU and accelerators",
  "rt-scheduling": "Real-time scheduling",
  "system-design": "System design",
  "safety-review": "Safety reviews",
  debugging: "Debugging",
  behavioural: "Behavioural",
};

export const LEVELS = ["foundation", "intermediate", "advanced", "senior", "staff"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_TITLES: Record<Level, string> = {
  foundation: "Foundation",
  intermediate: "Intermediate",
  advanced: "Advanced",
  senior: "Senior",
  staff: "Staff / Principal",
};

export type RubricItem = {
  id: string;
  label: string;
  /** Missing this in a real interview usually fails the round; scoring it 0 caps the attempt at 50 %. */
  critical?: boolean;
};

export type FollowUp = { id: string; question: string; keyPoints: string[] };

/** A drill whose main answer is C code that the runner compiles against hidden tests (PW-30, ADR-047). */
export type DrillCode = { starter: string; tests: string };

/** What the runner reported for the submitted code; null when it never ran. */
export type DrillTestResult = {
  status: "passed" | "failed" | "compile_error" | "runtime_error" | "timeout";
  passed: number;
  total: number;
  output: string;
};

export type Drill = {
  slug: string;
  title: string;
  category: Category;
  level: Level;
  /** Time limit for the main answer, in minutes. Follow-ups get FOLLOW_UP_MINUTES each. */
  minutes: number;
  /** The question as an interviewer would put it (markdown). */
  prompt: string;
  rubric: RubricItem[];
  /** A strong answer, revealed after submitting (markdown). */
  modelAnswer: string;
  /** Mistakes interviewers see often. */
  pitfalls: string[];
  /** Probing questions; FOLLOW_UPS_PER_ATTEMPT are drawn at random and hidden until the main answer is in. */
  followUps: FollowUp[];
  /** Lessons that teach the material. */
  lessons: string[];
  /** Present when the answer is code that can be run. The first C block of `modelAnswer` must pass its tests. */
  code?: DrillCode;
};

export const FOLLOW_UPS_PER_ATTEMPT = 2;
export const FOLLOW_UP_MINUTES = 3;

export const MODES = ["timed", "untimed", "study"] as const;
export type Mode = (typeof MODES)[number];

export const MODE_TITLES: Record<Mode, string> = {
  timed: "Timed",
  untimed: "Untimed",
  study: "Study (answer shown, not scored)",
};

export const CONFIDENCE_LABELS = ["Guess", "Unsure", "Sure"] as const;

/** 0 = missed, 1 = partly covered, 2 = fully covered. */
export const SCORE_LABELS = ["Missed", "Partly", "Covered"] as const;

/** Draw `n` distinct follow-up ids. `rand` returns [0, 1); injectable for tests. */
export function pickFollowUps(drill: Drill, n = FOLLOW_UPS_PER_ATTEMPT, rand: () => number = Math.random): string[] {
  const ids = drill.followUps.map((f) => f.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, Math.min(n, ids.length));
}

/** Keep only 0/1/2 scores for known ids. */
export function cleanScores(ids: string[], scores: Record<string, unknown>): Record<string, number> {
  const known = new Set(ids);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(scores)) if (known.has(k) && (v === 0 || v === 1 || v === 2)) out[k] = v;
  return out;
}

export const MAX_ANSWER_CHARS = 20_000;
export const MAX_CODE_CHARS = 64 * 1024;

export function cleanFollowUpAnswers(ids: string[], answers: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const v = answers[id];
    if (typeof v === "string") out[id] = v.slice(0, MAX_ANSWER_CHARS);
  }
  return out;
}

export type AttemptScore = {
  /** Main-answer rubric, 0–1, or null until every item is rated. */
  rubric: number | null;
  /** Follow-ups, 0–1, or null until every drawn follow-up is rated. */
  followUps: number | null;
  /** Combined 0–1 (null until fully rated). */
  overall: number | null;
  /** A critical rubric item was rated 0. */
  criticalMiss: boolean;
  /** Fraction of tests the submitted code passed; null when it never ran. */
  tests: number | null;
};

export const FOLLOW_UP_WEIGHT = 0.4;
export const CRITICAL_MISS_CAP = 0.5;
/** Code that fails a test keeps the attempt below the pass mark (readiness PASS = 0.7), whatever the self-scores say. */
export const FAILED_TESTS_CAP = 0.65;

/** Fraction of tests passed. Code that doesn't compile, crashes or hangs gets no credit for earlier checks. */
export function testFraction(t: DrillTestResult): number {
  if (t.status === "passed") return 1;
  return t.status === "failed" && t.total > 0 ? t.passed / t.total : 0;
}

/** The reference solution of a runnable drill: the first C block of its model answer, exactly as shown. */
export function referenceCode(d: Drill): string {
  return /```c\n([\s\S]*?)```/.exec(d.modelAnswer)?.[1] ?? "";
}

/**
 * Combine the main rubric (60 %) and the drawn follow-ups (40 %). Follow-ups are where rehearsed answers
 * break down, so they carry real weight; an unanswered follow-up still has to be rated (honestly: 0).
 * If the code of a runnable drill ran, the measured test result is half of the main part, and failing code can't pass.
 */
export function scoreAttempt(
  drill: Drill,
  followUpIds: string[],
  selfScores: Record<string, number>,
  followUpScores: Record<string, number>,
  testResult: DrillTestResult | null = null,
): AttemptScore {
  const rated = (ids: string[], s: Record<string, number>) => ids.every((id) => s[id] === 0 || s[id] === 1 || s[id] === 2);
  const mean = (ids: string[], s: Record<string, number>) => (ids.length ? ids.reduce((a, id) => a + s[id], 0) / (2 * ids.length) : 1);
  const rubricIds = drill.rubric.map((r) => r.id);
  const rubric = rated(rubricIds, selfScores) ? mean(rubricIds, selfScores) : null;
  const tests = testResult ? testFraction(testResult) : null;
  const followUps = rated(followUpIds, followUpScores) ? mean(followUpIds, followUpScores) : null;
  const criticalMiss = drill.rubric.some((r) => r.critical && selfScores[r.id] === 0);
  let overall: number | null = null;
  if (rubric !== null && followUps !== null) {
    const main = tests === null ? rubric : (rubric + tests) / 2;
    overall = followUpIds.length ? (1 - FOLLOW_UP_WEIGHT) * main + FOLLOW_UP_WEIGHT * followUps : main;
    if (tests !== null && tests < 1) overall = Math.min(overall, FAILED_TESTS_CAP);
    if (criticalMiss) overall = Math.min(overall, CRITICAL_MISS_CAP);
  }
  return { rubric, followUps, overall, criticalMiss, tests };
}

/** Seconds allowed for the whole attempt (main answer plus follow-ups). */
export function timeLimitSec(drill: Drill, followUpCount: number): number {
  return (drill.minutes + followUpCount * FOLLOW_UP_MINUTES) * 60;
}

export function formatClock(ms: number): string {
  const sign = ms < 0 ? "+" : "";
  const total = Math.floor(Math.abs(ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${sign}${m}:${String(s).padStart(2, "0")}`;
}

/** Structural problems in a drill (used by tests to keep the bank honest). */
export function drillProblems(d: Drill): string[] {
  const p: string[] = [];
  if (!/^[a-z0-9-]+$/.test(d.slug)) p.push("bad slug");
  if (!d.prompt.trim() || !d.modelAnswer.trim()) p.push("empty prompt or model answer");
  if (d.minutes < 2 || d.minutes > 60) p.push("minutes out of range");
  if (d.rubric.length < 3) p.push("needs at least 3 rubric items");
  if (!d.rubric.some((r) => r.critical)) p.push("needs at least one critical rubric item");
  if (new Set(d.rubric.map((r) => r.id)).size !== d.rubric.length) p.push("duplicate rubric ids");
  if (d.followUps.length < FOLLOW_UPS_PER_ATTEMPT + 1) p.push(`needs at least ${FOLLOW_UPS_PER_ATTEMPT + 1} follow-ups`);
  if (new Set(d.followUps.map((f) => f.id)).size !== d.followUps.length) p.push("duplicate follow-up ids");
  if (d.followUps.some((f) => f.keyPoints.length < 2)) p.push("follow-up needs at least 2 key points");
  if (d.pitfalls.length < 2) p.push("needs at least 2 pitfalls");
  if (d.lessons.length < 1) p.push("needs at least one lesson");
  if (d.code && !referenceCode(d)) p.push("a runnable drill needs a C block in its model answer");
  return p;
}
