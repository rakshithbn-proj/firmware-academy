import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The 14 lessons the 2026-12-21 audit flagged as shallow (curriculum-audit.md §5) were expanded in
// PW-09 with worked examples, a failure-analysis ("Debug this") section and an interview answer. This
// keeps them from silently losing that depth again.

const EXPANDED = [
  "volatile-and-mmio", "nvic-and-isrs", "caches-and-coherency", "kernel-locking",
  "gpu-architecture-overview", "power-thermal-management", "exception-levels-and-trustzone",
  "iso-26262-fundamentals", "do-178c", "arinc-653-partitioning", "tasks-and-scheduling",
  "cpp-zero-cost-abstractions", "pointers-and-memory-layout", "uart-basics",
];

function body(slug: string): string {
  const md = readFileSync(`content/lessons/${slug}.md`, "utf8");
  return md.slice(0, md.search(/^## References/m));
}

describe("lessons expanded in PW-09", () => {
  it.each(EXPANDED)("%s has a debug scenario, an interview answer and real length", (slug) => {
    const md = body(slug);
    expect(md).toMatch(/^## Debug this/m);
    expect(md).toMatch(/^## Interview answer/m);
    expect(md.split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(1200);
  });
});
