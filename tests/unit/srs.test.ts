import { describe, expect, it } from "vitest";
import { previewInterval, schedule, type CardState } from "@/lib/learning/srs";

const NEW: CardState = { ease: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };
const NOW = new Date("2026-01-01T00:00:00Z");
const DAY = 86_400_000;

describe("SM-2 schedule", () => {
  it("first good review → 1 day", () => {
    const s = schedule(NEW, "good", NOW);
    expect(s.intervalDays).toBe(1);
    expect(s.repetitions).toBe(1);
    expect(s.dueAt.getTime() - NOW.getTime()).toBe(DAY);
  });

  it("second good review → 6 days, then grows by ease", () => {
    const s1 = schedule(NEW, "good", NOW);
    const s2 = schedule(s1, "good", NOW);
    expect(s2.intervalDays).toBe(6);
    const s3 = schedule(s2, "good", NOW);
    expect(s3.intervalDays).toBe(Math.round(6 * s2.ease));
  });

  it("easy is longer than good, hard is shorter", () => {
    const mature: CardState = { ease: 2.5, intervalDays: 10, repetitions: 3, lapses: 0 };
    const hard = schedule(mature, "hard", NOW).intervalDays;
    const good = schedule(mature, "good", NOW).intervalDays;
    const easy = schedule(mature, "easy", NOW).intervalDays;
    expect(hard).toBeLessThan(good);
    expect(good).toBeLessThan(easy);
    expect(hard).toBeGreaterThan(10);
  });

  it("again resets repetitions, counts a lapse, relearns in 10 minutes", () => {
    const mature: CardState = { ease: 2.5, intervalDays: 30, repetitions: 5, lapses: 1 };
    const s = schedule(mature, "again", NOW);
    expect(s.repetitions).toBe(0);
    expect(s.intervalDays).toBe(0);
    expect(s.lapses).toBe(2);
    expect(s.dueAt.getTime() - NOW.getTime()).toBe(10 * 60_000);
    expect(s.ease).toBeLessThan(2.5);
  });

  it("ease never drops below 1.3", () => {
    let c: CardState = NEW;
    for (let i = 0; i < 20; i++) c = schedule(c, "again", NOW);
    expect(c.ease).toBe(1.3);
  });

  it("caps intervals at one year", () => {
    const c: CardState = { ease: 3, intervalDays: 300, repetitions: 10, lapses: 0 };
    expect(schedule(c, "easy", NOW).intervalDays).toBe(365);
  });

  it("previews human-readable intervals", () => {
    expect(previewInterval(NEW, "again", NOW)).toBe("10m");
    expect(previewInterval(NEW, "good", NOW)).toBe("1d");
    expect(previewInterval(NEW, "easy", NOW)).toBe("3d");
    expect(previewInterval({ ease: 2.5, intervalDays: 60, repetitions: 4, lapses: 0 }, "good", NOW)).toBe("5mo");
  });
});
