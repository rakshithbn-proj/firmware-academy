import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Every lesson cites the primary sources it was written from: a "## References" section with at least
// two list entries (PW-10). References is the last section of a lesson.

const DIR = "content/lessons";

function references(md: string): string[] | null {
  const prose = md.replace(/```[\s\S]*?```/g, "");
  const m = /^## References\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(prose);
  if (!m) return null;
  return [...m[1].matchAll(/^- \S.*$/gm)].map((e) => e[0]);
}

const lessons = readdirSync(DIR)
  .filter((f) => f.endsWith(".md"))
  .map((f) => ({ slug: f.replace(/\.md$/, ""), md: readFileSync(`${DIR}/${f}`, "utf8") }));

describe("lesson references", () => {
  it("every lesson has a References section with at least two entries", () => {
    const problems = lessons.flatMap((l) => {
      const refs = references(l.md);
      if (refs === null) return [`${l.slug}: no "## References" section`];
      return refs.length < 2 ? [`${l.slug}: ${refs.length} reference(s), need at least 2`] : [];
    });
    expect(lessons.length).toBeGreaterThan(100);
    expect(problems).toEqual([]);
  });

  it("References is the last section, so it cannot swallow lesson content", () => {
    const problems = lessons.filter((l) => /^## References\s*$[\s\S]*^## /m.test(l.md.replace(/```[\s\S]*?```/g, ""))).map((l) => l.slug);
    expect(problems).toEqual([]);
  });
});
