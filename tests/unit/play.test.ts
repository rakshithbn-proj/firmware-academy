import { describe, expect, it } from "vitest";
import { loadCurriculum } from "@/lib/db/seed/content";
import { getPlayLesson, lessonHref, playLessons } from "@/lib/play";
import { bytesOf, hex, joinBuggy, joinFixed } from "@/lib/play/address";

describe("lesson scripts", () => {
  const written = new Set(
    loadCurriculum().flatMap((t) => t.modules.flatMap((m) => m.lessons.filter((l) => l.contentMd).map((l) => l.slug))),
  );

  it.each(playLessons.map((l) => [l.slug, l] as const))("%s is complete", (slug, lesson) => {
    expect(written.has(slug)).toBe(true);
    expect(lesson.screens[0].kind).toBe("context");
    expect(lesson.screens.at(-1)!.kind).toBe("aloud");
    expect(lesson.thread.md).not.toBe("");
    for (const s of lesson.screens) {
      if (s.kind !== "fix") continue;
      expect(s.choices.filter((c) => c.right)).toHaveLength(1);
      for (const c of s.choices) expect(c.why).not.toBe("");
    }
  });

  it("links to the player only while the lesson is still to do", () => {
    const { slug } = playLessons[0];
    expect(lessonHref(slug, false)).toBe(`/lessons/${slug}/play`);
    expect(lessonHref(slug, true)).toBe(`/lessons/${slug}`);
    expect(lessonHref("dma", false)).toBe("/lessons/dma");
    expect(getPlayLesson("dma")).toBeNull();
  });
});

describe("the address that jumped", () => {
  it("is right below 2 GB and jumps at 2 GB", () => {
    expect(bytesOf(0x40001000)).toEqual([0x00, 0x10, 0x00, 0x40]);
    expect(joinBuggy(bytesOf(0x40001000))).toBe(BigInt(0x40001000));
    expect(joinBuggy(bytesOf(0x7fffffff))).toBe(BigInt(0x7fffffff));
    expect(hex(joinBuggy(bytesOf(0x80001000)), 16)).toBe("FFFFFFFF80001000"); // same as GCC's movsx
  });
  it("is right everywhere once fixed", () => {
    for (const a of [0, 0x40001000, 0x80001000, 0xffffffff]) expect(joinFixed(bytesOf(a))).toBe(BigInt(a));
  });
  it("ends the read past 4 GB, but a u32 sum drops the 1 in front", () => {
    const end = 0x80001000 + 0x80000000;
    expect(hex(end, 8)).toBe("100001000");
    expect(hex(end >>> 0, 8)).toBe("00001000");
  });
});
