import { describe, expect, it } from "vitest";
import { computeCoverage, coverageMarkdown, lessonStatus } from "@/lib/learning/coverage";

const L = (slug: string, written: boolean, hasCheck: boolean) => ({ slug, title: slug, written, hasCheck });

describe("coverage", () => {
  it("classifies lessons honestly", () => {
    expect(lessonStatus({ written: true, hasCheck: true })).toBe("complete");
    expect(lessonStatus({ written: true, hasCheck: false })).toBe("partial");
    expect(lessonStatus({ written: false, hasCheck: true })).toBe("planned");
    expect(lessonStatus({ written: false, hasCheck: false })).toBe("planned");
  });
  it("rolls up modules and tracks", () => {
    const [t] = computeCoverage([
      {
        slug: "t",
        title: "T",
        modules: [
          { slug: "a", title: "A", lessons: [L("a1", true, true), L("a2", true, true)] },
          { slug: "b", title: "B", lessons: [L("b1", true, true), L("b2", false, false)] },
          { slug: "c", title: "C", lessons: [L("c1", false, false)] },
        ],
      },
    ]);
    expect(t.modules.map((m) => m.status)).toEqual(["complete", "partial", "planned"]);
    expect(t.status).toBe("partial");
    expect([t.complete, t.total]).toEqual([3, 5]);
  });
  it("renders a matrix with totals", () => {
    const md = coverageMarkdown(computeCoverage([{ slug: "t", title: "T", modules: [{ slug: "a", title: "A", lessons: [L("x", false, false)] }] }]));
    expect(md).toContain("1 lessons — 0 complete, 0 partial, 1 planned");
    expect(md).toContain("| 1 | T | ⬜ Planned | 1 | 0/1 |");
  });
});
