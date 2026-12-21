import { describe, expect, it } from "vitest";
import { SEARCH_QUERY_MAX, offlineTutorReply, parseSearchQuery, searchSections, tokenize } from "@/lib/learning/search";
import { slugify, splitSections } from "@/lib/text/sections";

const docs = [
  {
    lessonSlug: "uart-basics",
    lessonTitle: "UART: Asynchronous Serial",
    contentMd:
      "## The frame\n\nIdle line is high. A start bit begins each frame.\n\n## Error flags\n\nA framing error means the stop bit read as 0, usually a baud mismatch.\n",
  },
  {
    lessonSlug: "nvic-and-isrs",
    lessonTitle: "The NVIC and Interrupt Service Routines",
    contentMd:
      "## Writing good ISRs\n\nKeep interrupt handlers short and clear the interrupt flag.\n\n```c\n## not a heading inside code\n```\n",
  },
];

describe("sections", () => {
  it("slugifies headings like GitHub", () => {
    expect(slugify("Write-1-to-clear flags")).toBe("write-1-to-clear-flags");
    expect(slugify('`volatile` means "every access is observable"')).toBe("volatile-means-every-access-is-observable");
    expect(slugify("I²C: Inter-Integrated Circuit")).toBe("i²c-inter-integrated-circuit");
  });
  it("splits on ## and ### but not inside code fences", () => {
    const s = splitSections(docs[1].contentMd);
    expect(s.map((x) => x.heading)).toEqual(["Writing good ISRs"]);
    expect(s[0].body).toContain("## not a heading inside code");
  });
});

describe("searchSections", () => {
  it("ranks the section that answers the question first, with an anchor", () => {
    const [hit] = searchSections(docs, "what causes a framing error?");
    expect(hit).toMatchObject({ lessonSlug: "uart-basics", heading: "Error flags", anchor: "error-flags" });
    expect(hit.excerpt).toContain("framing error");
  });
  it("matches simple plural forms", () => {
    expect(tokenize("Interrupts")).toEqual(tokenize("interrupt"));
    expect(searchSections(docs, "interrupts")[0].lessonSlug).toBe("nvic-and-isrs");
  });
  it("returns nothing for stop-words or unknown terms", () => {
    expect(searchSections(docs, "what is the")).toEqual([]);
    expect(searchSections(docs, "zigbee")).toEqual([]);
  });
});

describe("offlineTutorReply", () => {
  it("cites real lesson sections as links, never invented text", () => {
    const reply = offlineTutorReply(searchSections(docs, "framing error baud"), "no key.");
    expect(reply).toContain("The AI tutor is unavailable");
    expect(reply).toContain("(/lessons/uart-basics#error-flags)");
  });
  it("says so when nothing matches", () => {
    expect(offlineTutorReply([], "no key.")).toContain("couldn't find");
  });
});

describe("parseSearchQuery (PW-12 /search?q=)", () => {
  it("returns an empty query for a missing or non-string value", () => {
    expect(parseSearchQuery(undefined)).toBe("");
    expect(parseSearchQuery([])).toBe("");
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseSearchQuery(["dma", "uart"])).toBe("dma");
  });

  it("collapses whitespace and trims", () => {
    expect(parseSearchQuery("  priority \n\t inversion  ")).toBe("priority inversion");
  });

  it("caps the query length", () => {
    const q = parseSearchQuery("a".repeat(SEARCH_QUERY_MAX + 50));
    expect(q).toHaveLength(SEARCH_QUERY_MAX);
  });

  it("a query of only stop words finds nothing rather than everything", () => {
    expect(searchSections(docs, parseSearchQuery("what is the"), 25)).toEqual([]);
  });
});
