import { describe, expect, it } from "vitest";
import { DAILY_BUDGET_OPTIONS, dailyBudgetSchema, itemMinutes, type PlanItem, schedule, todayPlan, weeklyHours } from "@/lib/learning/plan";

// PW-14: "Today" fits the daily budget and adapts after missed days.

type Item = PlanItem & { done: boolean; title: string };
const weeks = (doneUpTo: (week: number, index: number) => boolean) =>
  schedule(null).map((w, i) => ({
    number: i + 1,
    items: w.items.map((it, j) => ({ ...it, title: `${it.kind}:${j}`, done: doneUpTo(i + 1, j) })) as Item[],
  }));
const onTrack = weeks((w) => w < 1); // nothing done, plan just started

describe("itemMinutes", () => {
  it("gives every item kind a positive estimate that fits the largest budget", () => {
    const max = Math.max(...DAILY_BUDGET_OPTIONS);
    for (const w of schedule(null))
      for (const it of w.items) {
        expect(itemMinutes(it)).toBeGreaterThan(0);
        expect(itemMinutes(it)).toBeLessThanOrEqual(max);
      }
  });
});

describe("todayPlan", () => {
  it("never exceeds the budget, for every budget, day and card load", () => {
    for (const budget of DAILY_BUDGET_OPTIONS)
      for (const day of [1, 3, 7, 8, 30, 64, 91])
        for (const due of [0, 3, 40, 500]) {
          const t = todayPlan({ weeks: onTrack, day, dueCards: due, budgetMinutes: budget });
          const sum = (t.cards?.minutes ?? 0) + t.entries.reduce((s, e) => s + e.minutes, 0);
          expect(sum).toBe(t.totalMinutes);
          expect(sum).toBeLessThanOrEqual(budget);
        }
  });

  it("puts due cards first, capped at a third of the budget", () => {
    const t = todayPlan({ weeks: onTrack, day: 1, dueCards: 500, budgetMinutes: 60 });
    expect(t.cards).toEqual({ count: 80, minutes: 20 });
    const light = todayPlan({ weeks: onTrack, day: 1, dueCards: 6, budgetMinutes: 60 });
    expect(light.cards).toEqual({ count: 6, minutes: 2 });
  });

  it("spreads this week's items over the days left, so day 1 takes a seventh (rounded up)", () => {
    const t = todayPlan({ weeks: onTrack, day: 1, dueCards: 0, budgetMinutes: 120 });
    const week1 = onTrack[0].items.length;
    expect(t.remainingThisWeek).toBe(week1);
    expect(t.daysLeftInWeek).toBe(7);
    expect(t.entries).toHaveLength(Math.ceil(week1 / 7));
    expect(t.entries.every((e) => e.week === 1 && !e.overdue)).toBe(true);
  });

  it("raises the daily share when days in the week were missed", () => {
    const t = todayPlan({ weeks: onTrack, day: 6, dueCards: 0, budgetMinutes: 120 });
    expect(t.daysLeftInWeek).toBe(2);
    expect(t.entries.length).toBeGreaterThan(todayPlan({ weeks: onTrack, day: 1, dueCards: 0, budgetMinutes: 120 }).entries.length);
  });

  it("after a missed week, earlier weeks' unfinished items come first and are counted as behind", () => {
    const t = todayPlan({ weeks: onTrack, day: 9, dueCards: 0, budgetMinutes: 60 });
    expect(t.behind).toBe(onTrack[0].items.length);
    expect(t.entries[0]).toMatchObject({ week: 1, overdue: true });
    expect(t.entries.every((e) => e.overdue)).toBe(true);
  });

  it("only this week's share once earlier weeks are finished", () => {
    const caughtUp = weeks((w) => w < 2);
    const t = todayPlan({ weeks: caughtUp, day: 9, dueCards: 0, budgetMinutes: 120 });
    expect(t.behind).toBe(0);
    expect(t.entries.every((e) => e.week === 2)).toBe(true);
  });

  it("names the next item when nothing fits a small budget", () => {
    const t = todayPlan({ weeks: onTrack, day: 1, dueCards: 0, budgetMinutes: 15 });
    expect(t.entries).toEqual([]);
    expect(t.next?.minutes).toBeGreaterThan(15);
  });

  it("skips an item that does not fit and still adds smaller ones after it", () => {
    const w = [
      {
        number: 1,
        items: [
          { kind: "scenario", slug: "a", done: false, title: "big" },
          { kind: "drill", slug: "b", done: false, title: "small" },
        ] as Item[],
      },
    ];
    const t = todayPlan({ weeks: w, day: 7, dueCards: 0, budgetMinutes: 30 });
    expect(t.entries.map((e) => e.item.title)).toEqual(["small"]);
    expect(t.next?.item.title).toBe("big");
  });

  it("clamps days outside the plan", () => {
    expect(todayPlan({ weeks: onTrack, day: -3, dueCards: 0, budgetMinutes: 45 }).daysLeftInWeek).toBe(7);
    expect(todayPlan({ weeks: onTrack, day: 400, dueCards: 0, budgetMinutes: 45 }).daysLeftInWeek).toBe(1);
  });
});

describe("study profile helpers (PW-37)", () => {
  it("converts the daily budget to weekly hours", () => {
    expect(weeklyHours(45)).toBe(5.3);
    expect(weeklyHours(60)).toBe(7);
    expect(weeklyHours(15)).toBe(1.8);
  });

  it("accepts only the offered budgets from a form value", () => {
    expect(dailyBudgetSchema.parse("90")).toBe(90);
    expect(dailyBudgetSchema.safeParse("50").success).toBe(false);
    expect(dailyBudgetSchema.safeParse("").success).toBe(false);
    expect(dailyBudgetSchema.safeParse(null).success).toBe(false);
  });
});
