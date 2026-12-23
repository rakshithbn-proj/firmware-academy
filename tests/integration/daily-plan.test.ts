import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getLesson } from "@/lib/db/queries/curriculum";
import { activePlan, planView, resetStudyProfile, saveStudyProfile, setDailyMinutes, startPlan, todayView } from "@/lib/db/queries/plan";
import { markLessonCompleted } from "@/lib/db/queries/progress";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const DAY = 86_400_000;

describe("daily plan (PW-14)", () => {
  it("is null without a plan, and setting a budget without a plan is a no-op", async () => {
    expect(await todayView()).toBeNull();
    expect(await setDailyMinutes(60)).toBe(false);
  });

  it("uses the stored budget, drops completed items and catches up after a missed week", async () => {
    const start = new Date("2026-03-02T09:00:00Z");
    await startPlan("safety-critical", start);
    expect((await activePlan())!.dailyMinutes).toBe(45);

    const day1 = (await todayView(start))!;
    expect(day1.budget).toBe(45);
    expect(day1.totalMinutes).toBeLessThanOrEqual(45);
    expect(day1.behind).toBe(0);
    const first = day1.entries[0];
    expect(first.item).toMatchObject({ kind: "lesson", slug: "integer-types-and-promotion" });

    // Completing the first item removes it from today's list.
    await markLessonCompleted((await getLesson("integer-types-and-promotion"))!.id, start);
    const after = (await todayView(start))!;
    expect(after.entries.some((e) => e.item.kind === "lesson" && e.item.slug === "integer-types-and-promotion")).toBe(false);

    // A larger budget is stored and used.
    expect(await setDailyMinutes(120)).toBe(true);
    const bigger = (await todayView(start))!;
    expect(bigger.budget).toBe(120);
    expect(bigger.totalMinutes).toBeLessThanOrEqual(120);

    // Nothing else done for a week: week 1's leftovers come first in week 2.
    const day9 = (await todayView(new Date(start.getTime() + 8 * DAY)))!;
    expect(day9.week).toBe(2);
    expect(day9.behind).toBeGreaterThan(0);
    expect(day9.entries[0]).toMatchObject({ week: 1, overdue: true });
  });

  it("the study profile starts a plan when there is none, then edits it in place (PW-37)", async () => {
    const start = new Date("2026-03-02T09:00:00Z");
    expect(await saveStudyProfile("gpu-firmware", 90, start)).toBe("started");
    let plan = (await activePlan())!;
    expect(plan).toMatchObject({ role: "gpu-firmware", dailyMinutes: 90, startedOn: "2026-03-02" });

    await markLessonCompleted((await getLesson("integer-types-and-promotion"))!.id, start);
    const later = new Date(start.getTime() + 40 * DAY); // week 6: depth order frozen
    await planView(later); // viewing in week 5+ freezes the depth order
    const frozen = (await activePlan())!.depthOrder;
    expect(frozen).not.toBeNull();

    expect(await saveStudyProfile("safety-critical", 30, later)).toBe("updated");
    plan = (await activePlan())!;
    expect(plan).toMatchObject({ id: plan.id, role: "safety-critical", dailyMinutes: 30, startedOn: "2026-03-02" });
    expect(plan.depthOrder).toEqual(frozen);
    const v = (await planView(later))!;
    expect(v.role.slug).toBe("safety-critical");
    expect(v.weeks[0].items.find((i) => i.kind === "lesson" && i.slug === "integer-types-and-promotion")!.done).toBe(true);
  });

  it("resetting the study profile removes every plan, keeps progress and allows a fresh start", async () => {
    const start = new Date("2026-03-02T09:00:00Z");
    await startPlan("safety-critical", start);
    await startPlan("gpu-firmware", start, 90);
    await markLessonCompleted((await getLesson("integer-types-and-promotion"))!.id, start);

    await resetStudyProfile();
    expect(await activePlan()).toBeNull(); // the older plan must not come back
    expect(await todayView(start)).toBeNull();

    const later = new Date(start.getTime() + 40 * DAY);
    expect(await saveStudyProfile("safety-critical", 30, later)).toBe("started");
    const v = (await planView(later))!;
    expect(v.day).toBe(1);
    expect(v.plan).toMatchObject({ role: "safety-critical", dailyMinutes: 30, depthOrder: null });
    expect(v.weeks[0].items.find((i) => i.kind === "lesson" && i.slug === "integer-types-and-promotion")!.done).toBe(true);
  });
});
