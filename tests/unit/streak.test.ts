import { describe, expect, it } from "vitest";
import { currentStreak, isoDay, lastNDays, longestStreak } from "@/lib/learning/streak";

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
  it("formats ISO days in UTC", () => {
    expect(isoDay(new Date("2026-05-04T23:59:59Z"))).toBe("2026-05-04");
  });
});
