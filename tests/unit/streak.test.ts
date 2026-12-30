import { describe, expect, it } from "vitest";
import { currentStreak, isoDay, lastNDays, longestStreak, startOfDay } from "@/lib/learning/streak";

describe("streaks", () => {
  it("counts consecutive days ending today", () => {
    expect(currentStreak(["2026-03-08", "2026-03-09", "2026-03-10"], "2026-03-10")).toBe(3);
  });
  it("keeps the streak alive if today has no activity yet", () => {
    expect(currentStreak(["2026-03-08", "2026-03-09"], "2026-03-10")).toBe(2);
  });
  it("breaks after a missed day", () => {
    expect(currentStreak(["2026-03-07", "2026-03-08"], "2026-03-10")).toBe(0);
  });
  it("handles month and year boundaries", () => {
    expect(currentStreak(["2025-12-31", "2026-01-01"], "2026-01-01")).toBe(2);
    expect(currentStreak(["2026-02-28", "2026-03-01"], "2026-03-01")).toBe(2);
  });
  it("computes the longest run", () => {
    expect(longestStreak(["2026-01-01", "2026-01-02", "2026-01-05", "2026-01-06", "2026-01-07"])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });
  it("lists the last N days oldest first", () => {
    expect(lastNDays(3, "2026-01-02")).toEqual(["2025-12-31", "2026-01-01", "2026-01-02"]);
  });
  it("starts the day at midnight in India", () => {
    expect(isoDay(new Date("2026-05-04T18:29:59Z"))).toBe("2026-05-04"); // 23:59:59
    expect(isoDay(new Date("2026-05-04T18:30:00Z"))).toBe("2026-05-05"); // 00:00
    expect(isoDay(startOfDay("2026-05-05"))).toBe("2026-05-05");
    expect(startOfDay("2026-05-05").toISOString()).toBe("2026-05-04T18:30:00.000Z");
  });
});
