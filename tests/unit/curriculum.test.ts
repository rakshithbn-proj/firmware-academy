import { describe, expect, it } from "vitest";
import { curriculum } from "@/lib/db/seed/curriculum";

describe("curriculum seed data", () => {
  const tracks = curriculum;
  const modules = tracks.flatMap((t) => t.modules);
  const lessons = modules.flatMap((m) => m.lessons);

  it("has globally unique slugs per entity type", () => {
    for (const list of [tracks, modules, lessons]) {
      const slugs = list.map((x) => x.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });
  it("uses URL-safe slugs", () => {
    for (const x of [...tracks, ...modules, ...lessons]) expect(x.slug).toMatch(/^[a-z0-9-]+$/);
  });
  it("every lesson has objectives", () => {
    for (const l of lessons) expect(l.objectives.length).toBeGreaterThan(0);
  });
  it("hand-written lessons start with a level-2 heading and have no level-1 heading", () => {
    const written = lessons.filter((l) => l.contentMd);
    expect(written.length).toBeGreaterThanOrEqual(4);
    for (const l of written) {
      expect(l.contentMd!.trimStart().startsWith("## ")).toBe(true);
      expect(l.contentMd).not.toMatch(/^# /m);
    }
  });
});
