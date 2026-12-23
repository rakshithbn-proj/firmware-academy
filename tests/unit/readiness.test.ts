import { PASS } from "@/lib/learning/readiness";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DrillTestResult } from "@/lib/learning/drills";
import { drills, getDrill } from "@/lib/learning/drill-bank";
import {
  CATEGORIES,
  cleanFollowUpAnswers,
  cleanScores,
  drillProblems,
  type Drill,
  FOLLOW_UPS_PER_ATTEMPT,
  formatClock,
  LEVELS,
  pickFollowUps,
  FAILED_TESTS_CAP,
  scoreAttempt,
  timeLimitSec,
} from "@/lib/learning/drills";
import {
  answerPoints,
  type AttemptEvidence,
  attemptWeight,
  calibration,
  categoryReadiness,
  drillStats,
  getRole,
  LEVEL_CAP,
  pickSimulation,
  readinessReport,
  recencyWeight,
  REHEARSED_CAP,
  roleReadiness,
  ROLES,
  SIMULATION_SIZE,
} from "@/lib/learning/readiness";

const NOW = new Date("2026-06-01T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

/** Deterministic [0, 1) sequence. */
function seq(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

function attempt(drillSlug: string, score: number, opts: Partial<AttemptEvidence> = {}): AttemptEvidence {
  return { drillSlug, mode: "timed", startedAt: NOW, durationSec: 600, limitSec: 900, score, confidence: 2, ...opts };
}

describe("drill bank", () => {
  it("every drill is structurally complete and links real lessons", () => {
    for (const d of drills) {
      expect(drillProblems(d), d.slug).toEqual([]);
      for (const l of d.lessons) expect(existsSync(`content/lessons/${l}.md`), `${d.slug} → ${l}`).toBe(true);
    }
    expect(new Set(drills.map((d) => d.slug)).size).toBe(drills.length);
  });

  it("covers all 12 categories with at least five drills and a spread of levels", () => {
    for (const c of CATEGORIES) {
      const inCat = drills.filter((d) => d.category === c);
      expect(inCat.length, c).toBeGreaterThanOrEqual(5);
      expect(new Set(inCat.map((d) => d.level)).size, c).toBeGreaterThanOrEqual(3);
    }
    for (const l of LEVELS) expect(drills.some((d) => d.level === l), l).toBe(true);
    // Every category can be passed at senior level or above.
    for (const c of CATEGORIES) {
      expect(drills.some((d) => d.category === c && LEVELS.indexOf(d.level) >= LEVELS.indexOf("senior")), c).toBe(true);
    }
  });

  it("markdown in prompts and model answers has balanced code fences", () => {
    for (const d of drills) {
      for (const md of [d.prompt, d.modelAnswer]) expect((md.match(/```/g) ?? []).length % 2, d.slug).toBe(0);
    }
  });
});

describe("attempt scoring", () => {
  const d = getDrill("spsc-ring-buffer") as Drill;
  const all = (v: number) => Object.fromEntries(d.rubric.map((r) => [r.id, v]));
  const fu = pickFollowUps(d, FOLLOW_UPS_PER_ATTEMPT, seq(3));

  it("draws distinct follow-ups, differently for different random streams", () => {
    expect(fu).toHaveLength(FOLLOW_UPS_PER_ATTEMPT);
    expect(new Set(fu).size).toBe(fu.length);
    const draws = new Set<string>();
    for (let s = 1; s < 40; s++) draws.add(pickFollowUps(d, 2, seq(s)).sort().join(","));
    expect(draws.size).toBeGreaterThan(1);
  });

  it("is null until every rubric item and follow-up is rated", () => {
    expect(scoreAttempt(d, fu, {}, {}).overall).toBeNull();
    expect(scoreAttempt(d, fu, all(2), {}).overall).toBeNull();
    expect(scoreAttempt(d, fu, all(2), { [fu[0]]: 2 }).overall).toBeNull();
  });

  it("weights follow-ups at 40 %: a perfect main answer with failed follow-ups is 60 %", () => {
    const s = scoreAttempt(d, fu, all(2), Object.fromEntries(fu.map((id) => [id, 0])));
    expect(s.rubric).toBe(1);
    expect(s.followUps).toBe(0);
    expect(s.overall).toBeCloseTo(0.6);
  });

  it("caps an attempt at 50 % when a critical rubric item is missed", () => {
    const crit = d.rubric.find((r) => r.critical)!;
    const s = scoreAttempt(d, fu, { ...all(2), [crit.id]: 0 }, Object.fromEntries(fu.map((id) => [id, 2])));
    expect(s.criticalMiss).toBe(true);
    expect(s.overall).toBe(0.5);
  });

  it("counts the measured test result as half of the main part, and failing code can't pass (PW-30)", () => {
    const run = (status: DrillTestResult["status"], passed: number, total: number) => ({ status, passed, total, output: "" });
    const fus = (v: number) => Object.fromEntries(fu.map((id) => [id, v]));
    expect(scoreAttempt(d, fu, all(2), fus(2), run("passed", 8, 8))).toMatchObject({ overall: 1, tests: 1 });
    expect(scoreAttempt(d, fu, all(1), fus(2), run("passed", 8, 8)).overall).toBeCloseTo(0.6 * 0.75 + 0.4);
    // Perfect self-scores don't help: 7 of 8 checks would be 96 %.
    expect(scoreAttempt(d, fu, all(2), fus(2), run("failed", 7, 8)).overall).toBe(FAILED_TESTS_CAP);
    expect(FAILED_TESTS_CAP).toBeLessThan(PASS);
    // A crash gets nothing for the checks before it.
    expect(scoreAttempt(d, fu, all(2), fus(0), run("runtime_error", 7, 7)).overall).toBeCloseTo(0.3);
    // Never run (no runner): scored as before.
    expect(scoreAttempt(d, fu, all(2), fus(2), null)).toMatchObject({ overall: 1, tests: null });
  });

  it("cleans scores and answers to known ids and valid values", () => {
    expect(cleanScores(["a", "b"], { a: 2, b: 3, c: 1 })).toEqual({ a: 2 });
    expect(cleanFollowUpAnswers(["x"], { x: "hi", y: "no", z: 5 })).toEqual({ x: "hi" });
    expect(timeLimitSec(d, 2)).toBe((d.minutes + 6) * 60);
    expect(formatClock(-61_000)).toBe("+1:01");
  });
});

describe("readiness resists memorisation", () => {
  const bank = drills;
  const cat = "rt-scheduling" as const;
  const rtDrills = bank.filter((d) => d.category === cat);

  it("study mode counts for nothing and untimed counts half", () => {
    expect(attemptWeight(attempt("x", 1, { mode: "study" }), NOW)).toBe(0);
    expect(attemptWeight(attempt("x", 1, { mode: "untimed", startedAt: NOW }), NOW)).toBe(0.5);
    expect(attemptWeight(attempt("x", 1, { startedAt: NOW }), NOW)).toBe(1);
  });

  it("evidence decays with a 45-day half-life", () => {
    expect(recencyWeight(daysAgo(45), NOW)).toBeCloseTo(0.5);
    expect(recencyWeight(daysAgo(90), NOW)).toBeCloseTo(0.25);
  });

  it("penalises badly overtime timed attempts", () => {
    expect(attemptWeight(attempt("x", 1, { startedAt: NOW, durationSec: 2000, limitSec: 900 }), NOW)).toBeCloseTo(0.8);
  });

  it("caps a drill rehearsed three or more times in 30 days", () => {
    const s = drillStats([attempt("d", 1, { startedAt: daysAgo(3) }), attempt("d", 1, { startedAt: daysAgo(2) }), attempt("d", 1)], NOW).get("d")!;
    expect(s.rehearsed).toBe(true);
    expect(s.score).toBe(REHEARSED_CAP);
  });

  it("gives repeats diminishing weight, so one lucky retry cannot erase a failure", () => {
    const s = drillStats([attempt("d", 0.2, { startedAt: daysAgo(2) }), attempt("d", 1)], NOW).get("d")!;
    // Second attempt has half weight: (0.2·w + 1·w/2) / (1.5w) ≈ 0.47.
    expect(s.score).toBeGreaterThan(0.4);
    expect(s.score).toBeLessThan(0.55);
  });

  it("caps a category by the highest level passed under time pressure", () => {
    const easy = rtDrills.filter((d) => d.level === "intermediate");
    const stats = drillStats(easy.map((d) => attempt(d.slug, 1)), NOW);
    const c = categoryReadiness(cat, bank, stats);
    expect(c.levelReached).toBe("intermediate");
    expect(c.score).toBeLessThanOrEqual(Math.round(100 * LEVEL_CAP.intermediate));
  });

  it("does not award a level from untimed attempts", () => {
    const stats = drillStats(rtDrills.map((d) => attempt(d.slug, 1, { mode: "untimed" })), NOW);
    expect(categoryReadiness(cat, bank, stats).levelReached).toBeNull();
  });

  it("rewards breadth: one perfect drill scores well below three", () => {
    const one = categoryReadiness(cat, bank, drillStats([attempt(rtDrills[0].slug, 1)], NOW));
    const three = categoryReadiness(cat, bank, drillStats(rtDrills.map((d) => attempt(d.slug, 1)), NOW));
    expect(three.score).toBeGreaterThan(one.score + 25);
    expect(three.levelReached).toBe("staff");
    expect(three.score).toBe(100);
  });

  it("scores an untouched category zero", () => {
    expect(categoryReadiness("gpu", bank, new Map()).score).toBe(0);
  });
});

describe("confidence calibration", () => {
  it("scores sure-right highest and sure-wrong negative", () => {
    expect(answerPoints({ correct: true, confidence: 2 })).toBe(1);
    expect(answerPoints({ correct: true, confidence: 0 })).toBe(0.2);
    expect(answerPoints({ correct: false, confidence: 2 })).toBe(-0.5);
    expect(answerPoints({ correct: false, confidence: 0 })).toBe(0);
  });

  it("guessing everything right is not the same as knowing it", () => {
    const guessed = calibration(Array.from({ length: 20 }, () => ({ correct: true, confidence: 0, at: daysAgo(1) })), NOW);
    const known = calibration(Array.from({ length: 20 }, () => ({ correct: true, confidence: 2, at: daysAgo(1) })), NOW);
    expect(guessed.knowledge).toBe(20);
    expect(known.knowledge).toBe(100);
  });

  it("applies an overconfidence multiplier only with enough sure answers", () => {
    const mk = (n: number, wrong: number) =>
      Array.from({ length: n }, (_, i) => ({ correct: i >= wrong, confidence: 2, at: daysAgo(1) }));
    expect(calibration(mk(5, 5), NOW).multiplier).toBe(1);
    expect(calibration(mk(20, 2), NOW).multiplier).toBe(1); // 10 % wrong: tolerated
    expect(calibration(mk(20, 6), NOW).multiplier).toBeCloseTo(0.8); // 30 % wrong
    expect(calibration(mk(20, 20), NOW).multiplier).toBeCloseTo(0.7); // floor
  });
});

describe("role readiness", () => {
  it("weights categories by role and lists the highest-impact gaps", () => {
    const role = getRole("gpu-firmware");
    const gpuDrills = drills.filter((d) => d.category === "gpu");
    const r = readinessReport(drills, gpuDrills.map((d) => attempt(d.slug, 1)), [], role, NOW);
    const gpuScore = (report: typeof r) => report.categories.find((c) => c.category === "gpu")!.score;
    expect(gpuScore(r)).toBe(100);
    const noStaff = gpuDrills.filter((d) => d.level !== "staff");
    expect(gpuScore(readinessReport(drills, noStaff.map((d) => attempt(d.slug, 1)), [], role, NOW))).toBe(95); // capped at senior
    expect(r.role.score).toBeGreaterThan(0);
    expect(r.role.score).toBeLessThan(30);
    expect(r.role.verdict).toBe("not-yet");
    expect(r.role.gaps[0].category).toBe("linux-drivers");
  });

  it("does not call a candidate ready without a timed senior pass in every core area", () => {
    const role = getRole("safety-critical");
    const cats = CATEGORIES.map((c) => ({ category: c, score: 90, levelReached: c === "rt-scheduling" ? ("advanced" as const) : ("senior" as const), attempted: 3, total: 3 }));
    const r = roleReadiness(role, cats, { answers: 0, sure: 0, sureAccuracy: null, guessAccuracy: null, multiplier: 1, knowledge: null });
    expect(r.score).toBe(90);
    expect(r.verdict).toBe("close");
    expect(r.blockers.join(" ")).toContain("rt-scheduling");
  });

  it("unknown role slugs fall back to the first role", () => {
    expect(getRole("nope").slug).toBe(ROLES[0].slug);
  });
});

describe("mock loops", () => {
  it("picks distinct categories, ends with a behavioural round, and varies with the random stream", () => {
    const role = getRole("linux-bsp");
    const picks = pickSimulation(role, drills, new Map(), NOW, seq(7));
    expect(picks).toHaveLength(SIMULATION_SIZE);
    const cats = picks.map((s) => getDrill(s)!.category);
    expect(new Set(cats).size).toBe(cats.length);
    expect(cats[cats.length - 1]).toBe("behavioural");
    for (const c of cats.slice(0, -1)) expect(role.weights[c]).toBeGreaterThan(0);
    const variety = new Set<string>();
    for (let s = 1; s < 30; s++) variety.add(pickSimulation(role, drills, new Map(), NOW, seq(s)).join(","));
    expect(variety.size).toBeGreaterThan(3);
  });
});
