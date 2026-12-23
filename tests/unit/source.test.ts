import { describe, expect, it } from "vitest";
import { mockSourceLesson } from "@/lib/ai/mock";
import { sourceLessonPrompt } from "@/lib/ai/prompts";
import {
  parseLicenseResponse,
  spdxFromHeader,
  clampRange,
  curatedRepos,
  githubBlobUrl,
  languageFor,
  looksLikeText,
  numberLines,
  OwnerRepo,
  parentPaths,
  parseRepoInput,
  RepoPath,
  Sha,
  sliceLines,
  splitLines,
  linkSourceCitations,
  findFiles,
  MAX_INDEX_FILES,
  parseTreeResponse,
  pickReadme,
  readmeExcerpt,
  ThreadSource,
  excerptsProblem,
  formatExcerpt,
  isSearchable,
  MAX_LESSON_EXCERPTS,
  newLessonHref,
  parseExcerpt,
  parseExcerpts,
  searchLines,
  validateCitations,
  validateLessonCitations,
} from "@/lib/github/source";

describe("input validation", () => {
  it("accepts GitHub names and rejects traversal", () => {
    expect(OwnerRepo.safeParse("zephyrproject-rtos").success).toBe(true);
    expect(OwnerRepo.safeParse("../etc").success).toBe(false);
    expect(RepoPath.safeParse("drivers/i2c/busses").success).toBe(true);
    for (const bad of ["../x", "a/../b", "/abs", "a//b", "a\\b", "./a"]) expect(RepoPath.safeParse(bad).success, bad).toBe(false);
    expect(Sha.safeParse("a".repeat(40)).success).toBe(true);
    expect(Sha.safeParse("main").success).toBe(false);
  });

  it("parses repo inputs and URLs", () => {
    expect(parseRepoInput("FreeRTOS/FreeRTOS-Kernel")).toEqual({ owner: "FreeRTOS", repo: "FreeRTOS-Kernel" });
    expect(parseRepoInput("https://github.com/torvalds/linux/tree/master/drivers/gpio")).toEqual({
      owner: "torvalds",
      repo: "linux",
      ref: "master",
      path: "drivers/gpio",
    });
    expect(parseRepoInput("https://github.com/mcu-tools/mcuboot.git")).toEqual({ owner: "mcu-tools", repo: "mcuboot" });
    expect(parseRepoInput("acme/fw/src/main.c")).toEqual({ owner: "acme", repo: "fw", path: "src/main.c" });
    expect(parseRepoInput("just-one")).toBeNull();
    expect(parseRepoInput("https://evil.example/a/b")).toBeNull();
  });
});

describe("lines and ranges", () => {
  const content = "a\nb\nc\nd\n";
  it("splits, clamps and slices", () => {
    expect(splitLines(content)).toEqual(["a", "b", "c", "d"]);
    expect(splitLines("x\r\ny")).toEqual(["x", "y"]);
    expect(clampRange(4, 3, 2)).toEqual({ start: 2, end: 3 });
    expect(clampRange(4, 3, 99)).toEqual({ start: 3, end: 4 });
    expect(clampRange(4, 5, 9)).toBeNull();
    expect(clampRange(4, 1.5, 2)).toBeNull();
    expect(sliceLines(content, 2, 3)).toBe("b\nc");
    expect(numberLines(["x", "y"], 9)).toBe(" 9| x\n10| y");
  });

  it("keeps only citations inside the file and the excerpt", () => {
    const out = validateCitations(
      [
        { startLine: 12, endLine: 10, note: "reversed is fine" },
        { startLine: 10, endLine: 12 }, // duplicate
        { startLine: 5, endLine: 11 }, // starts before the excerpt
        { startLine: 15, endLine: 120 }, // beyond the file
        { startLine: 14, endLine: 14 },
      ],
      { path: "f.c", totalLines: 100 },
      { start: 10, end: 20 },
    );
    expect(out).toEqual([
      { path: "f.c", startLine: 10, endLine: 12, note: "reversed is fine" },
      { path: "f.c", startLine: 14, endLine: 14 },
    ]);
  });

  it("drops the mock's deliberate out-of-range citation", () => {
    const m = mockSourceLesson({ excerpts: [{ path: "src/uart.c", startLine: 9, endLine: 15 }] });
    expect(validateCitations(m.citations, { path: "src/uart.c", totalLines: 25 }, { start: 9, end: 15 })).toHaveLength(1);
  });
});

describe("misc helpers", () => {
  it("builds pinned permalinks", () => {
    expect(githubBlobUrl("o", "r", "abc", "dir/a b.c", 3, 7)).toBe("https://github.com/o/r/blob/abc/dir/a%20b.c#L3-L7");
    expect(githubBlobUrl("o", "r", "abc", "x.c", 3, 3)).toBe("https://github.com/o/r/blob/abc/x.c#L3");
  });

  it("detects binary content and languages", () => {
    expect(looksLikeText("int main(void) { return 0; }\n")).toBe(true);
    expect(looksLikeText("ab\0cd")).toBe(false);
    expect(languageFor("drivers/gpio/gpio-pl061.c")).toBe("c");
    expect(languageFor("arch/arm/boot/dts/foo.dtsi")).toBe("dts");
    expect(languageFor("drivers/gpio/Kconfig")).toBe("kconfig");
    expect(languageFor("startup.S")).toBe("asm");
  });

  it("builds breadcrumbs and prompts", () => {
    expect(parentPaths("a/b/c.c")).toEqual([
      { name: "a", path: "a" },
      { name: "b", path: "a/b" },
    ]);
    const p = sourceLessonPrompt({
      owner: "o",
      repo: "r",
      sha: "s",
      excerpts: [
        { path: "x.c", language: "c", startLine: 1, endLine: 1, numbered: "1| int x;" },
        { path: "y.h", language: "c", startLine: 7, endLine: 7, numbered: "7| extern int x;" },
      ],
    });
    expect(p).toContain("commit s");
    expect(p).toContain("1| int x;");
    expect(p).toContain("File: y.h (c), lines 7-7");
  });

  it("curated repos have valid names and paths", () => {
    for (const r of curatedRepos) {
      expect(OwnerRepo.safeParse(r.owner).success && OwnerRepo.safeParse(r.repo).success).toBe(true);
      for (const s of r.start) expect(RepoPath.safeParse(s.path).success).toBe(true);
    }
  });
});

describe("licence attribution (PW-19)", () => {
  it("reads GitHub's licence response, treating unrecognised licences as unidentified", () => {
    expect(parseLicenseResponse({ path: "LICENSE", license: { spdx_id: "Apache-2.0", name: "Apache License 2.0" } })).toEqual({
      kind: "spdx",
      spdx: "Apache-2.0",
      name: "Apache License 2.0",
      path: "LICENSE",
    });
    expect(parseLicenseResponse({ path: "COPYING", license: { spdx_id: "NOASSERTION", name: "Other" } })).toEqual({
      kind: "unidentified",
      path: "COPYING",
    });
    expect(parseLicenseResponse({ path: "LICENSE", license: null })).toEqual({ kind: "unidentified", path: "LICENSE" });
    expect(parseLicenseResponse({ path: "../etc/passwd", license: { spdx_id: "MIT" } })).toEqual({ kind: "none" });
    expect(parseLicenseResponse("nonsense")).toEqual({ kind: "none" });
  });

  it("finds an SPDX tag in a file's first lines, in C, shell and markup comments", () => {
    expect(spdxFromHeader("// SPDX-License-Identifier: GPL-2.0\n#include <x.h>\n")).toBe("GPL-2.0");
    expect(spdxFromHeader("/* SPDX-License-Identifier: (GPL-2.0-only OR BSD-2-Clause) */\n")).toBe("(GPL-2.0-only OR BSD-2-Clause)");
    expect(spdxFromHeader("#!/bin/sh\n# SPDX-License-Identifier: MIT\n")).toBe("MIT");
    expect(spdxFromHeader("<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n")).toBe("CC-BY-4.0");
  });

  it("ignores tags deep in a file and anything that isn't an SPDX expression", () => {
    expect(spdxFromHeader("a\n".repeat(20) + "// SPDX-License-Identifier: MIT\n")).toBeNull();
    expect(spdxFromHeader("// SPDX-License-Identifier: <script>alert(1)</script>\n")).toBeNull();
    expect(spdxFromHeader("// SPDX-License-Identifier:   \n")).toBeNull();
    expect(spdxFromHeader("int main(void) { return 0; }\n")).toBeNull();
  });
});

describe("repository-grounded tutor (PW-18)", () => {
  const SHA = "0123456789abcdef0123456789abcdef01234567";
  const src = { owner: "acme", repo: "firmware", sha: SHA, path: "src/uart.c", startLine: 9, endLine: 15 };

  it("validates a pinned excerpt", () => {
    expect(ThreadSource.safeParse(src).success).toBe(true);
    expect(ThreadSource.safeParse({ ...src, endLine: 8 }).success).toBe(false);
    expect(ThreadSource.safeParse({ ...src, startLine: 1, endLine: 10_000 }).success).toBe(false);
    expect(ThreadSource.safeParse({ ...src, path: "../etc/passwd" }).success).toBe(false);
    expect(ThreadSource.safeParse({ ...src, sha: "main" }).success).toBe(false);
  });

  it("links citations inside the excerpt and marks the rest unverified", () => {
    const out = linkSourceCitations("See [L10-L12] and [L9], but [L40] too.", src);
    expect(out).toContain(`[L10–L12](${githubBlobUrl("acme", "firmware", SHA, "src/uart.c", 10, 12)})`);
    expect(out).toContain(`[L9](${githubBlobUrl("acme", "firmware", SHA, "src/uart.c", 9, 9)})`);
    expect(out).toContain("L40 _(outside the attached excerpt, not verified)_");
    expect(linkSourceCitations("[L8-L10]", src)).toContain("not verified");
  });

  it("leaves code fences and existing links alone", () => {
    const md = "```c\nx[L10] = 1;\n```\n[L10](https://example.com)";
    expect(linkSourceCitations(md, src)).toBe(md);
  });
});

describe("repository index (PW-22)", () => {
  it("keeps only valid blob paths, sorted, and reports truncation", () => {
    const t = parseTreeResponse({
      truncated: false,
      tree: [
        { path: "src", type: "tree" },
        { path: "src/b.c", type: "blob", size: 3 },
        { path: "a.md", type: "blob" },
        { path: "../evil", type: "blob", size: 1 },
        { path: "sub", type: "commit" },
      ],
    });
    expect(t).toEqual({
      files: [
        { path: "a.md", size: 0 },
        { path: "src/b.c", size: 3 },
      ],
      truncated: false,
    });
    expect(parseTreeResponse({ tree: [], truncated: true }).truncated).toBe(true);
    expect(parseTreeResponse(null)).toEqual({ files: [], truncated: false });
    const many = Array.from({ length: MAX_INDEX_FILES + 1 }, (_, i) => ({ path: `f${i}.c`, type: "blob", size: 1 }));
    const capped = parseTreeResponse({ tree: many });
    expect(capped.files).toHaveLength(MAX_INDEX_FILES);
    expect(capped.truncated).toBe(true);
  });

  it("picks the root README, preferring markdown", () => {
    expect(pickReadme(["docs/README.md", "README", "README.md"])).toBe("README.md");
    expect(pickReadme(["README.rst", "src/x.c"])).toBe("README.rst");
    expect(pickReadme(["docs/README.md"])).toBeNull();
  });

  it("extracts the README's opening prose without markup", () => {
    const md = [
      "# Project",
      "[![CI](https://x/badge.svg)](https://x)",
      "",
      "A **tiny** RTOS for [Cortex-M](https://arm.com) parts.",
      "Runs in 2 KB of RAM.",
      "",
      "```c",
      "int main(void);",
      "```",
      "<p align=center><img src=x></p>",
      "",
      "Second paragraph.",
    ].join("\n");
    expect(readmeExcerpt(md)).toBe("A tiny RTOS for Cortex-M parts. Runs in 2 KB of RAM.\n\nSecond paragraph.");
    expect(readmeExcerpt("word ".repeat(400), 50)).toHaveLength(50);
    expect(readmeExcerpt("# Only a heading")).toBe("");
    expect(readmeExcerpt("Text <scr<script>ipt>alert(1)")).toBe("Text alert(1)");
    expect(readmeExcerpt("Use <b>bold</b> > plain")).toBe("Use bold  plain");
  });

  it("finds files by name, best matches first, with every term required", () => {
    const paths = [
      "drivers/tty/serial/uart_core.c",
      "src/uart.c",
      "src/uart.h",
      "docs/uart-notes.md",
      "src/gpio.c",
      "test/uart/uart_test.c",
    ];
    expect(findFiles(paths, "uart.c")[0]).toBe("src/uart.c");
    expect(findFiles(paths, "uart").slice(0, 2)).toEqual(["src/uart.c", "src/uart.h"]);
    expect(findFiles(paths, "serial uart")).toEqual(["drivers/tty/serial/uart_core.c"]);
    expect(findFiles(paths, "GPIO")).toEqual(["src/gpio.c"]);
    expect(findFiles(paths, "   ")).toEqual([]);
    expect(findFiles(paths, "uart", 2)).toHaveLength(2);
  });
});

describe("lessons over several files (PW-22)", () => {
  const uart = { path: "src/uart.c", startLine: 9, endLine: 15 };
  const gpio = { path: "src/gpio.c", startLine: 1, endLine: 3 };

  it("round-trips excerpts through the URL and drops what isn't valid", () => {
    expect(parseExcerpt(formatExcerpt(uart))).toEqual(uart);
    expect(parseExcerpt("odd:name.c:2-4")).toEqual({ path: "odd:name.c", startLine: 2, endLine: 4 });
    for (const bad of ["src/uart.c", "../x.c:1-2", "/etc/passwd:1-2", "a.c:9-3", "a.c:0-3", "a.c:1-900", ":1-2"]) expect(parseExcerpt(bad), bad).toBeNull();
    expect(parseExcerpts(undefined)).toEqual([]);
    expect(parseExcerpts("src/uart.c:9-15")).toEqual([uart]);
    expect(parseExcerpts(["src/uart.c:9-15", "nonsense", "src/uart.c:9-15", "src/gpio.c:1-3"])).toEqual([uart, gpio]);
    expect(parseExcerpts(Array.from({ length: 9 }, (_, i) => `f${i}.c:1-2`))).toHaveLength(MAX_LESSON_EXCERPTS);

    const q = new URL(newLessonHref({ owner: "o", repo: "r", sha: "s" }, [uart, gpio]), "http://x").searchParams;
    expect(parseExcerpts(q.getAll("x"))).toEqual([uart]);
    expect([q.get("path"), q.get("start"), q.get("end")]).toEqual(["src/gpio.c", "1", "3"]);
  });

  it("limits the number of excerpts and the lines in total", () => {
    const big = (i: number) => ({ path: `f${i}.c`, startLine: 1, endLine: 200 });
    expect(excerptsProblem([])).toMatch(/Select/);
    expect(excerptsProblem([big(1), big(2)])).toBeNull();
    expect(excerptsProblem([big(1), big(2), gpio])).toMatch(/400 lines in total \(now 403\)/);
    expect(excerptsProblem(Array.from({ length: 5 }, () => gpio))).toMatch(/at most 4/);
  });

  it("keeps a citation only inside an excerpt of the file it names", () => {
    const files = [
      { ...uart, totalLines: 25 },
      { ...gpio, totalLines: 3 },
    ];
    const cite = (path: string | undefined, startLine: number, endLine: number) => ({ path, startLine, endLine });
    expect(
      validateLessonCitations(
        [cite("src/gpio.c", 2, 3), cite("src/uart.c", 10, 12), cite("src/gpio.c", 10, 12), cite("src/uart.c", 1, 3), cite("other.c", 2, 3), cite(undefined, 2, 3)],
        files,
      ),
    ).toEqual([cite("src/uart.c", 10, 12), cite("src/gpio.c", 2, 3)]);
    // Overlapping excerpts of one file don't repeat a citation; a single excerpt implies the path.
    expect(validateLessonCitations([cite("src/uart.c", 10, 12)], [files[0], { ...files[0], startLine: 10 }])).toHaveLength(1);
    expect(validateLessonCitations([cite("uart.c", 10, 12)], [files[0]])).toEqual([cite("src/uart.c", 10, 12)]);
  });
});

describe("search inside files (PW-22)", () => {
  it("only considers source and text files of a sensible size", () => {
    const ok = (path: string, size = 100) => isSearchable({ path, size });
    expect(["a/uart.c", "Makefile", "x.dtsi", "notes.txt", "linux_%.bbappend", "Kconfig.debug"].every((p) => ok(p))).toBe(true);
    expect(["logo.png", "fw.bin", "LICENSE", "lib.a"].some((p) => ok(p))).toBe(false);
    expect(ok("huge.c", 600 * 1024) || ok("empty.c", 0)).toBe(false);
  });

  it("finds literal text without regard to case, counting every line", () => {
    const src = "a\r\n  UART_DR = x;\nuart_dr\n(.*)\n";
    expect(searchLines(src, "uart_dr")).toEqual({
      hits: [
        { line: 2, text: "UART_DR = x;" },
        { line: 3, text: "uart_dr" },
      ],
      total: 2,
    });
    expect(searchLines(src, ".*").hits).toEqual([{ line: 4, text: "(.*)" }]);
    expect(searchLines(src, "uart", 1)).toMatchObject({ total: 2, hits: [{ line: 2 }] });
    expect(searchLines(src, "")).toEqual({ hits: [], total: 0 });
  });
});
