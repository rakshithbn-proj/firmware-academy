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
  validateCitations,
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
    const m = mockSourceLesson({ path: "src/uart.c", start: 9, end: 15 });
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
    const p = sourceLessonPrompt({ owner: "o", repo: "r", sha: "s", path: "x.c", language: "c", numbered: "1| int x;" });
    expect(p).toContain("commit s");
    expect(p).toContain("1| int x;");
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
