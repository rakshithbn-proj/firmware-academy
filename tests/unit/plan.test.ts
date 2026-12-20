import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seedExercises } from "@/lib/db/seed/exercises-content";
import { getDrill } from "@/lib/learning/drill-bank";
import { getScenario } from "@/lib/learning/design-scenarios";
import { CATEGORIES } from "@/lib/learning/drills";
import { DEPTH_BLOCKS, diagnosticDrills, orderDepth, PLAN_DAYS, planDay, schedule, WEEKS, weekOf } from "@/lib/learning/plan";
import { getRole, ROLES } from "@/lib/learning/readiness";

describe("90-day plan content", () => {
  const weeks = schedule(null);
  it("has 13 weeks covering 91 days, three phases in order", () => {
    expect(weeks).toHaveLength(WEEKS);
    expect(PLAN_DAYS).toBe(WEEKS * 7);
    expect(weeks.map((w) => w.phase)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3]);
  });

  it("references only real lessons, exercises, drills and scenarios", () => {
    const exSlugs = new Set(seedExercises.map((e) => e.slug));
    for (const w of weeks)
      for (const it of w.items) {
        if (it.kind === "lesson") expect(existsSync(`content/lessons/${it.slug}.md`), it.slug).toBe(true);
        if (it.kind === "exercise") expect(exSlugs.has(it.slug), it.slug).toBe(true);
        if (it.kind === "drill") expect(getDrill(it.slug), it.slug).toBeDefined();
        if (it.kind === "scenario") expect(getScenario(it.slug), it.slug).toBeDefined();
      }
  });

  it("puts every interview category somewhere in the plan", () => {
    const covered = new Set(weeks.flatMap((w) => w.categories));
    for (const c of CATEGORIES) expect(covered.has(c), c).toBe(true);
  });
});

describe("scheduling", () => {
  it("counts plan days and weeks from the start date", () => {
    expect(planDay("2026-01-01", "2026-01-01")).toBe(1);
    expect(planDay("2026-01-01", "2026-01-08")).toBe(8);
    expect(weekOf(1)).toBe(1);
    expect(weekOf(7)).toBe(1);
    expect(weekOf(8)).toBe(2);
    expect(weekOf(500)).toBe(WEEKS);
    expect(weekOf(-3)).toBe(1);
  });

  it("orders depth blocks by role-weighted gaps and tolerates bad stored orders", () => {
    const role = getRole("gpu-firmware");
    const cats = CATEGORIES.map((c) => ({ category: c, score: c === "linux-drivers" ? 90 : 10, levelReached: null, attempted: 0, total: 3 }));
    const order = orderDepth(role, cats);
    expect(order[0]).toBe("gpu"); // weight 3, score 10
    expect(order.indexOf("linux-drivers")).toBeGreaterThan(order.indexOf("gpu"));
    expect(new Set(order).size).toBe(DEPTH_BLOCKS.length);
    const s = schedule(["safety", "bogus"]);
    expect(s[4].key).toBe("safety");
    expect(s.filter((w) => w.phase === 2)).toHaveLength(DEPTH_BLOCKS.length);
  });

  it("builds a six-drill diagnostic from the role's most-tested areas", () => {
    for (const r of ROLES) {
      const d = diagnosticDrills(r);
      expect(d).toHaveLength(6);
      const cats = d.map((s) => getDrill(s)!.category);
      expect(new Set(cats).size).toBe(6);
      for (const c of cats) expect(r.weights[c]).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("concept coverage map", () => {
  it("names only written lessons and real practice items", async () => {
    const { conceptMapProblems } = await import("@/lib/db/seed/coverage-matrix");
    expect(conceptMapProblems()).toEqual([]);
  });
});

describe("generated concept matrix", () => {
  it("docs/curriculum-coverage-matrix.md is up to date (run `npm run coverage`)", async () => {
    const { readFileSync } = await import("node:fs");
    const { buildCoverageMatrix } = await import("@/lib/db/seed/coverage-matrix");
    expect(readFileSync("docs/curriculum-coverage-matrix.md", "utf8")).toBe(buildCoverageMatrix());
  });
});
