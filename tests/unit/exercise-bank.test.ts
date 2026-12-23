import { describe, expect, it } from "vitest";
import { curriculumOutline } from "@/lib/db/seed/curriculum";
import { seedExercises } from "@/lib/db/seed/exercises-content";

const trackOf = new Map(curriculumOutline.flatMap((t) => t.modules.flatMap((m) => m.lessons.map((l) => [l.slug, t.slug] as const))));

describe("exercise bank", () => {
  it("has unique slugs, real lessons, hints and unique check names", () => {
    expect(new Set(seedExercises.map((e) => e.slug)).size).toBe(seedExercises.length);
    for (const e of seedExercises) {
      expect(trackOf.has(e.lessonSlug), `${e.slug} -> ${e.lessonSlug}`).toBe(true);
      expect(e.hints.length, e.slug).toBeGreaterThanOrEqual(2);
      const names = [...e.tests.matchAll(/CHECK(?:_EQ)?\("([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(names).size, e.slug).toBe(names.length);
    }
  });

  // PW-25: at least two labs per technical track, three for Embedded Linux.
  it("covers every technical track", () => {
    const count = (track: string) => seedExercises.filter((e) => trackOf.get(e.lessonSlug) === track).length;
    for (const t of curriculumOutline.filter((t) => t.slug !== "interview-prep"))
      expect(count(t.slug), t.slug).toBeGreaterThanOrEqual(t.slug === "embedded-linux" ? 3 : 2);
  });
});
