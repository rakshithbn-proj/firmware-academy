// Pure helpers for lesson markdown: heading anchors and section splitting. Used by the renderer
// (heading ids), search (section-level citations), bookmarks and exact resume.

/** GitHub-style heading slug: lower-case, punctuation removed, spaces → hyphens. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^\p{Letter}\p{Number}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

export type Section = { heading: string; anchor: string; body: string };

/** Split markdown into level-2/3 sections. Text before the first heading becomes an intro section. */
export function splitSections(md: string): Section[] {
  const sections: Section[] = [];
  let current: Section = { heading: "", anchor: "", body: "" };
  let inFence = false;
  for (const line of md.split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const m = !inFence && /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      if (current.heading || current.body.trim()) sections.push(current);
      current = { heading: m[2], anchor: slugify(m[2]), body: "" };
    } else {
      current.body += line + "\n";
    }
  }
  if (current.heading || current.body.trim()) sections.push(current);
  return sections;
}
