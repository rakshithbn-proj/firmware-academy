// Local, AI-free search over lesson sections. Powers the offline tutor and lesson search.
// Small corpus (hundreds of sections): a simple BM25 in memory is fast and dependency-free.
import { splitSections } from "@/lib/text/sections";

const STOP = new Set(
  "a an and are as at be but by can do does for from how i if in into is it its me my of on or so than that the their then there these this to was what when where which who why will with you your should would could about vs".split(
    " ",
  ),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9_]+/g) ?? []).filter((t) => t.length > 1 && !STOP.has(t)).map(stem);
}

/** Very light stemming so "interrupts" matches "interrupt". */
function stem(t: string): string {
  if (t.length > 4 && t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.length > 3 && t.endsWith("es") && !t.endsWith("ses")) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  return t;
}

export type SearchDoc = { lessonSlug: string; lessonTitle: string; contentMd: string };
export type SearchHit = { lessonSlug: string; lessonTitle: string; heading: string; anchor: string; excerpt: string; score: number };

export function searchSections(docs: SearchDoc[], query: string, limit = 3): SearchHit[] {
  const q = [...new Set(tokenize(query))];
  if (!q.length) return [];
  const units = docs.flatMap((d) =>
    splitSections(d.contentMd).map((s) => {
      // Title and heading words count extra.
      const tokens = [...tokenize(d.lessonTitle), ...tokenize(s.heading), ...tokenize(s.heading), ...tokenize(s.body)];
      return { d, s, tokens };
    }),
  );
  if (!units.length) return [];
  const avg = units.reduce((n, u) => n + u.tokens.length, 0) / units.length;
  const df = new Map<string, number>();
  for (const u of units) for (const t of new Set(u.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
  const k1 = 1.2;
  const b = 0.75;
  const scored = units.map((u) => {
    const tf = new Map<string, number>();
    for (const t of u.tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const t of q) {
      const f = tf.get(t) ?? 0;
      if (!f) continue;
      const idf = Math.log(1 + (units.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      score += (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * u.tokens.length) / avg));
    }
    return { u, score };
  });
  return scored
    .filter((x) => x.score > 0)
    .sort((a, b2) => b2.score - a.score)
    .slice(0, limit)
    .map(({ u, score }) => ({
      lessonSlug: u.d.lessonSlug,
      lessonTitle: u.d.lessonTitle,
      heading: u.s.heading,
      anchor: u.s.anchor,
      excerpt: excerpt(u.s.body, q),
      score: Math.round(score * 100) / 100,
    }));
}

export const SEARCH_QUERY_MAX = 200;

/**
 * Normalise a `?q=` value from the URL: first value if repeated, whitespace collapsed, trimmed,
 * capped at SEARCH_QUERY_MAX characters. Never throws, so a hand-edited URL just searches less.
 */
export function parseSearchQuery(raw: string | string[] | undefined): string {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first !== "string") return "";
  return first.replace(/\s+/g, " ").trim().slice(0, SEARCH_QUERY_MAX).trim();
}

/** First prose paragraph (not code) that mentions a query term, trimmed to ~300 chars. */
function excerpt(body: string, q: string[]): string {
  const paras = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("```") && !p.startsWith("|"));
  const hit = paras.find((p) => tokenize(p).some((t) => q.includes(t))) ?? paras[0] ?? "";
  const flat = hit.replace(/\s+/g, " ");
  return flat.length > 300 ? flat.slice(0, 297).replace(/\s\S*$/, "") + "…" : flat;
}

/** The offline tutor's reply: grounded links to the user's own lessons, never invented text. */
export function offlineTutorReply(hits: SearchHit[], reason: string): string {
  const head = `**The AI tutor is unavailable** — ${reason}\n\n`;
  if (!hits.length)
    return (
      head +
      "I couldn't find a hand-written lesson section matching your question. Try different keywords, browse **Learn**, or check the **Source explorer**."
    );
  return (
    head +
    "Here is what your lessons say about it:\n\n" +
    hits
      .map(
        (h) =>
          `**[${h.lessonTitle} › ${h.heading || "Introduction"}](/lessons/${h.lessonSlug}${h.anchor ? `#${h.anchor}` : ""})**\n\n> ${h.excerpt}`,
      )
      .join("\n\n")
  );
}
