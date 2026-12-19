import { describe, expect, it } from "vitest";
import { curriculum } from "@/lib/db/seed/curriculum";
import { seedQuizzes } from "@/lib/db/seed/quizzes-content";
import { quizProblems } from "@/lib/learning/quiz";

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

  it("hand-written lessons have no stray escaped backticks or unbalanced code fences", () => {
    for (const l of lessons.filter((x) => x.contentMd)) {
      expect(l.contentMd, l.slug).not.toContain("\\`");
      expect((l.contentMd!.match(/^```/gm) ?? []).length % 2, l.slug).toBe(0);
    }
  });
  it("every hand-written lesson has a well-formed lesson-check quiz", () => {
    for (const l of lessons.filter((x) => x.contentMd)) {
      const quiz = seedQuizzes[l.slug];
      expect(quiz, `${l.slug} needs a quiz in quizzes-content.ts`).toBeDefined();
      expect(quiz.length, l.slug).toBeGreaterThanOrEqual(5);
      expect(quizProblems(quiz), l.slug).toEqual([]);
    }
  });
  it("quiz banks only reference lessons that exist", () => {
    const slugs = new Set(lessons.map((l) => l.slug));
    for (const slug of Object.keys(seedQuizzes)) expect(slugs.has(slug), slug).toBe(true);
  });
});
