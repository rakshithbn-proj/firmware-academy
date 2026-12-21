import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadCurriculum } from "@/lib/db/seed/content";
import { slugify } from "@/lib/text/sections";

// Lessons link to each other as [Title](/lessons/<slug>#<section>). Every such link must reach a
// hand-written lesson, use its current title, and name a section that exists, so cross-references
// cannot silently rot when lessons are renamed or restructured.

const DIR = "content/lessons";
const lessons = new Map(loadCurriculum().flatMap((t) => t.modules.flatMap((m) => m.lessons)).map((l) => [l.slug, l]));

function prose(md: string): string {
  return md.replace(/```[\s\S]*?```/g, "");
}

function headings(md: string): Set<string> {
  return new Set([...prose(md).matchAll(/^#{2,3} (.+)$/gm)].map((m) => slugify(m[1].trim())));
}

const links = readdirSync(DIR)
  .filter((f) => f.endsWith(".md"))
  .flatMap((file) =>
    [...prose(readFileSync(`${DIR}/${file}`, "utf8")).matchAll(/\[([^\]\[\n]+)\]\(\/lessons\/([a-z0-9-]+)(?:#([a-z0-9-]+))?\)/g)].map(
      (m) => ({ from: file.replace(/\.md$/, ""), text: m[1], slug: m[2], anchor: m[3] }),
    ),
  );

describe("links between lessons", () => {
  it("exist, and every one is checked below (link text on one line)", () => {
    expect(links.length).toBeGreaterThan(20);
    const raw = readdirSync(DIR)
      .filter((f) => f.endsWith(".md"))
      .reduce((n, f) => n + (prose(readFileSync(`${DIR}/${f}`, "utf8")).match(/\]\(\/lessons\//g)?.length ?? 0), 0);
    expect(raw).toBe(links.length);
  });

  it("point to hand-written lessons, by their current title, and to real sections", () => {
    const problems: string[] = [];
    for (const l of links) {
      const target = lessons.get(l.slug);
      if (!target) {
        problems.push(`${l.from}: unknown lesson ${l.slug}`);
        continue;
      }
      if (l.slug === l.from) problems.push(`${l.from}: links to itself`);
      const file = `${DIR}/${l.slug}.md`;
      if (!existsSync(file)) {
        problems.push(`${l.from}: ${l.slug} is only planned`);
        continue;
      }
      if (l.text.replace(/\*/g, "") !== target.title) problems.push(`${l.from}: "${l.text}" should be "${target.title}"`);
      if (l.anchor && !headings(readFileSync(file, "utf8")).has(l.anchor)) problems.push(`${l.from}: ${l.slug}#${l.anchor} has no such section`);
    }
    expect(problems).toEqual([]);
  });
});
