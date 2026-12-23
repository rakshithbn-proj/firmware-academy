// Pure helpers for the source explorer: validation, permalinks, line ranges and citation checks.
import { z } from "zod";

export const OwnerRepo = z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,99})$/, "Invalid GitHub name");
export const Sha = z.string().regex(/^[0-9a-f]{40}$/, "Expected a full commit SHA");
export const RepoPath = z
  .string()
  .max(1000)
  .refine((p) => !p.split("/").some((seg) => seg === ".." || seg === "."), "Invalid path")
  .refine((p) => !p.startsWith("/") && !p.includes("//") && !/[\0\\]/.test(p), "Invalid path");

/** Files larger than this are not fetched or cached (keeps the database and pages small). */
export const MAX_FILE_BYTES = 512 * 1024;
/** Largest range a lesson can quote. */
export const MAX_EXCERPT_LINES = 200;

export type CuratedRepo = { owner: string; repo: string; why: string; start: { path: string; label: string }[] };

/** Well-known, permissively readable embedded code bases with good starting points. */
export const curatedRepos: CuratedRepo[] = [
  {
    owner: "FreeRTOS",
    repo: "FreeRTOS-Kernel",
    why: "A small, readable RTOS kernel: scheduler, queues and the Cortex-M context switch.",
    start: [
      { path: "tasks.c", label: "Scheduler and task control blocks" },
      { path: "queue.c", label: "Queues, semaphores and mutexes" },
      { path: "portable/GCC/ARM_CM4F", label: "Cortex-M4F port (PendSV context switch)" },
    ],
  },
  {
    owner: "zephyrproject-rtos",
    repo: "zephyr",
    why: "A modern RTOS with a device model, devicetree and hundreds of drivers.",
    start: [
      { path: "drivers/serial", label: "UART drivers" },
      { path: "kernel", label: "Kernel: threads, scheduling, work queues" },
      { path: "include/zephyr/drivers", label: "Driver APIs" },
    ],
  },
  {
    owner: "torvalds",
    repo: "linux",
    why: "The Linux kernel: real platform, I²C, SPI and GPIO drivers to study.",
    start: [
      { path: "drivers/i2c/busses", label: "I²C controller drivers" },
      { path: "drivers/gpio", label: "GPIO drivers" },
      { path: "include/linux/platform_device.h", label: "Platform device API" },
    ],
  },
  {
    owner: "mcu-tools",
    repo: "mcuboot",
    why: "A secure bootloader for microcontrollers: image validation, swap and rollback.",
    start: [
      { path: "boot/bootutil/src", label: "Boot logic and image validation" },
      { path: "docs/design.md", label: "Design document" },
    ],
  },
  {
    owner: "ARM-software",
    repo: "CMSIS_6",
    why: "Arm's Cortex-M core headers: NVIC, SysTick and core register access.",
    start: [{ path: "CMSIS/Core/Include", label: "Core headers (core_cm4.h, cmsis_gcc.h)" }],
  },
];

export function githubBlobUrl(owner: string, repo: string, sha: string, path: string, start?: number, end?: number) {
  const anchor = start ? `#L${start}${end && end !== start ? `-L${end}` : ""}` : "";
  return `https://github.com/${owner}/${repo}/blob/${sha}/${path.split("/").map(encodeURIComponent).join("/")}${anchor}`;
}

export function splitLines(content: string): string[] {
  const lines = content.split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** 1-based inclusive line range, clamped; null if it is empty or out of the file. */
export function clampRange(totalLines: number, start: number, end: number): { start: number; end: number } | null {
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  const s = Math.max(1, Math.min(start, end));
  const e = Math.min(totalLines, Math.max(start, end));
  if (s > totalLines || e < 1 || s > e) return null;
  return { start: s, end: e };
}

export function sliceLines(content: string, start: number, end: number): string {
  return splitLines(content)
    .slice(start - 1, end)
    .join("\n");
}

export type Citation = { path: string; startLine: number; endLine: number; note?: string };

/**
 * Keep only citations that point inside the cited file and inside the allowed range (the excerpt
 * the explanation was written from). Anything else is dropped rather than shown.
 */
export function validateCitations(
  citations: { startLine: number; endLine: number; note?: string }[],
  file: { path: string; totalLines: number },
  allowed: { start: number; end: number },
): Citation[] {
  const out: Citation[] = [];
  const seen = new Set<string>();
  for (const c of citations) {
    const r = clampRange(file.totalLines, c.startLine, c.endLine);
    if (!r || r.start !== Math.min(c.startLine, c.endLine) || r.end !== Math.max(c.startLine, c.endLine)) continue;
    if (r.start < allowed.start || r.end > allowed.end) continue;
    const key = `${r.start}-${r.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ path: file.path, startLine: r.start, endLine: r.end, ...(c.note ? { note: c.note.slice(0, 300) } : {}) });
  }
  return out.sort((a, b) => a.startLine - b.startLine);
}

/** Heuristic: binary files contain NUL bytes or many control characters. */
export function looksLikeText(content: string): boolean {
  if (content.includes("\0")) return false;
  const sample = content.slice(0, 8000);
  let ctrl = 0;
  for (let i = 0; i < sample.length; i++) {
    const c = sample.charCodeAt(i);
    if (c < 9 || (c > 13 && c < 32)) ctrl++;
  }
  return ctrl <= sample.length * 0.01;
}

const LANG: Record<string, string> = {
  c: "c",
  h: "c",
  cc: "cpp",
  cpp: "cpp",
  hpp: "cpp",
  hh: "cpp",
  s: "asm",
  S: "asm",
  rs: "rust",
  py: "python",
  dts: "dts",
  dtsi: "dts",
  md: "markdown",
  rst: "rst",
  txt: "text",
  yaml: "yaml",
  yml: "yaml",
  cmake: "cmake",
  ld: "ld",
  mk: "make",
  sh: "bash",
  json: "json",
  kconfig: "kconfig",
};

export function languageFor(path: string): string {
  const name = path.split("/").pop() ?? "";
  if (/^(Makefile|Kbuild)$/.test(name)) return "make";
  if (/^Kconfig/.test(name)) return "kconfig";
  if (name === "CMakeLists.txt") return "cmake";
  const ext = name.includes(".") ? name.split(".").pop()! : "";
  return LANG[ext] ?? LANG[ext.toLowerCase()] ?? "text";
}

/** Parent directories for breadcrumb navigation: "a/b/c.c" → ["a", "a/b"]. */
export function parentPaths(path: string): { name: string; path: string }[] {
  const parts = path.split("/").filter(Boolean);
  return parts.slice(0, -1).map((name, i) => ({ name, path: parts.slice(0, i + 1).join("/") }));
}

/**
 * Accepts "owner/repo", "owner/repo/path…" or a github.com URL (…/tree|blob/<ref>/<path>).
 * Refs containing slashes are not supported in URLs; the path then starts after the first segment.
 */
export function parseRepoInput(input: string): { owner: string; repo: string; ref?: string; path?: string } | null {
  let s = input.trim();
  s = s
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\.git$/, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const parts = s.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repo, kind, ref, ...rest] = parts;
  if (!OwnerRepo.safeParse(owner).success || !OwnerRepo.safeParse(repo).success) return null;
  if ((kind === "tree" || kind === "blob") && ref) {
    const path = rest.join("/");
    return { owner, repo, ref, ...(path && RepoPath.safeParse(path).success ? { path } : {}) };
  }
  const path = parts.slice(2).join("/");
  return { owner, repo, ...(path && RepoPath.safeParse(path).success ? { path } : {}) };
}

/** Number each line, for prompts and plain-text excerpts. */
export function numberLines(lines: string[], firstLine: number): string {
  const width = String(firstLine + lines.length - 1).length;
  return lines.map((l, i) => `${String(firstLine + i).padStart(width, " ")}| ${l}`).join("\n");
}

// ─── Licences (PW-19) ────────────────────────────────────────────────────────

/** The repository's licence at a pinned commit, as GitHub's licence detection reports it. */
export type RepoLicense =
  | { kind: "spdx"; spdx: string; name: string; path: string }
  | { kind: "unidentified"; path: string }
  | { kind: "none" };

const SpdxId = z.string().regex(/^[A-Za-z0-9.+-]{1,64}$/);
const LicenseResponse = z.object({
  path: RepoPath,
  license: z
    .object({ spdx_id: z.string().nullable().optional(), name: z.string().max(200).optional() })
    .nullable()
    .optional(),
});

/** Parse `GET /repos/{o}/{r}/license?ref={sha}`. GitHub reports unrecognised licences as NOASSERTION. */
export function parseLicenseResponse(raw: unknown): RepoLicense {
  const r = LicenseResponse.safeParse(raw);
  if (!r.success) return { kind: "none" };
  const id = r.data.license?.spdx_id ?? "";
  if (!SpdxId.safeParse(id).success || id === "NOASSERTION" || id === "NONE") return { kind: "unidentified", path: r.data.path };
  return { kind: "spdx", spdx: id, name: r.data.license?.name?.trim() || id, path: r.data.path };
}

/**
 * The `SPDX-License-Identifier:` tag in a file's first lines (the Linux kernel and many firmware
 * projects tag every file), or null. Only SPDX expression characters are kept.
 */
export function spdxFromHeader(content: string): string | null {
  const head = content.split(/\r?\n/, 10).join("\n");
  const m = /SPDX-License-Identifier:\s*([^\n]*)/.exec(head);
  if (!m) return null;
  // Drop a trailing comment terminator (C "*/", markup "--" + ">"); the whitelist below does the rest.
  let raw = m[1];
  for (const end of ["*/", "--"]) {
    const i = raw.indexOf(end);
    if (i >= 0) raw = raw.slice(0, i);
  }
  const expr = raw.trim().slice(0, 120);
  return /^[A-Za-z0-9.+\-() ]+$/.test(expr) && /[A-Za-z0-9]/.test(expr) ? expr.replace(/\s+/g, " ") : null;
}

// ─── Repository-grounded tutor threads (PW-18) ───────────────────────────────

/** A pinned excerpt attached to a tutor thread. */
export const ThreadSource = z
  .object({
    owner: OwnerRepo,
    repo: OwnerRepo,
    sha: Sha,
    path: RepoPath,
    startLine: z.number().int().min(1).max(1_000_000),
    endLine: z.number().int().min(1).max(1_000_000),
  })
  .refine((s) => s.endLine >= s.startLine && s.endLine - s.startLine + 1 <= MAX_EXCERPT_LINES, "Invalid line range");
export type ThreadSource = z.infer<typeof ThreadSource>;

const CITE = /\[L(\d{1,7})(?:\s*[-–]\s*L?(\d{1,7}))?\](?!\()/g;

/**
 * Turn the tutor's `[L12]` / `[L12-L18]` citations into permalinks at the pinned commit, but only
 * when they fall inside the attached excerpt. A citation outside it is kept as plain text and marked
 * unverified, so a hallucinated line number never looks like a source. Code blocks are left alone.
 */
export function linkSourceCitations(md: string, src: ThreadSource): string {
  return md
    .split(/(```[\s\S]*?(?:```|$))/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part.replace(CITE, (_m, a: string, b?: string) => {
            const s = Number(a);
            const e = b ? Number(b) : s;
            const lo = Math.min(s, e);
            const hi = Math.max(s, e);
            const label = lo === hi ? `L${lo}` : `L${lo}–L${hi}`;
            if (lo < src.startLine || hi > src.endLine) return `${label} _(outside the attached excerpt, not verified)_`;
            return `[${label}](${githubBlobUrl(src.owner, src.repo, src.sha, src.path, lo, hi)})`;
          }),
    )
    .join("");
}

// ─── Repository registry and file index (PW-22) ──────────────────────────────

/** Files kept per indexed repository; GitHub's recursive tree itself stops at about 100 000 entries. */
export const MAX_INDEX_FILES = 20_000;

export type IndexedFile = { path: string; size: number };

/** Files ("blob" entries) from `GET /repos/{o}/{r}/git/trees/{sha}?recursive=1`, sorted, capped. */
export function parseTreeResponse(raw: unknown): { files: IndexedFile[]; truncated: boolean } {
  const r = (raw ?? {}) as { tree?: unknown; truncated?: unknown };
  const entries = Array.isArray(r.tree) ? (r.tree as { path?: unknown; type?: unknown; size?: unknown }[]) : [];
  const files = entries
    .filter((e) => e.type === "blob" && typeof e.path === "string" && RepoPath.safeParse(e.path).success)
    .map((e) => ({ path: e.path as string, size: typeof e.size === "number" ? e.size : 0 }))
    .sort((a, b) => a.path.localeCompare(b.path));
  return { files: files.slice(0, MAX_INDEX_FILES), truncated: r.truncated === true || files.length > MAX_INDEX_FILES };
}

/** The root README, preferring markdown. */
export function pickReadme(paths: string[]): string | null {
  const root = paths.filter((p) => !p.includes("/") && /^readme(\.[a-z]+)?$/i.test(p));
  return root.find((p) => /\.(md|markdown)$/i.test(p)) ?? root.find((p) => /^readme$/i.test(p)) ?? root[0] ?? null;
}

/**
 * The opening prose of a README as plain text (no headings, badges, images, HTML or code), at most
 * `max` characters. A deterministic summary: no AI, nothing invented.
 */
export function readmeExcerpt(md: string, max = 600): string {
  const out: string[] = [];
  let inFence = false;
  let para: string[] = [];
  const flush = () => {
    const t = para.join(" ").trim();
    if (t) out.push(t);
    para = [];
  };
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      flush();
      continue;
    }
    if (inFence) continue;
    if (!line.trim() || /^\s*(#|=+\s*$|-+\s*$|<|\||>\s*\[!)/.test(line)) {
      flush();
      continue;
    }
    let text = line
      .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "") // linked badges
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"); // links → text
    // Strip inline tags until nothing changes, then drop any stray angle brackets.
    // The excerpt is rendered as plain text, but keep it free of markup anyway.
    let prev: string;
    do {
      prev = text;
      text = text.replace(/<[^<>]*>/g, "");
    } while (text !== prev);
    text = text
      .replace(/[<>]/g, "")
      .replace(/[`*_]{1,3}/g, "")
      .trim();
    if (text) para.push(text);
    if (out.join(" ").length >= max) break;
  }
  flush();
  const s = out.join("\n\n");
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/**
 * Find files by name: every space-separated term must appear in the path (case-insensitive). Ranked
 * by where the last term matches: exact file name, then name prefix, then name, then anywhere.
 */
export function findFiles(paths: string[], query: string, limit = 50): string[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  if (terms.length === 0) return [];
  const last = terms[terms.length - 1];
  const ranked: { p: string; rank: number }[] = [];
  for (const p of paths) {
    const lp = p.toLowerCase();
    if (!terms.every((t) => lp.includes(t))) continue;
    const name = lp.slice(lp.lastIndexOf("/") + 1);
    const rank = name === last || name.replace(/\.[^.]+$/, "") === last ? 0 : name.startsWith(last) ? 1 : name.includes(last) ? 2 : 3;
    ranked.push({ p, rank });
  }
  return ranked
    .sort((a, b) => a.rank - b.rank || a.p.split("/").length - b.p.split("/").length || a.p.localeCompare(b.p))
    .slice(0, limit)
    .map((r) => r.p);
}

// ─── Lessons over several files (PW-22) ──────────────────────────────────────

/** Excerpts one lesson can combine, all from the same commit, and their lines in total. */
export const MAX_LESSON_EXCERPTS = 4;
export const MAX_LESSON_LINES = 400;

export const Excerpt = z
  .object({
    path: RepoPath.min(1),
    startLine: z.number().int().min(1).max(1_000_000),
    endLine: z.number().int().min(1).max(1_000_000),
  })
  .refine((e) => e.endLine >= e.startLine && e.endLine - e.startLine + 1 <= MAX_EXCERPT_LINES, "Invalid line range");
export type Excerpt = z.infer<typeof Excerpt>;

/** "src/uart.c:9-15", the form used in the explorer's URLs. */
export const formatExcerpt = (e: Excerpt) => `${e.path}:${e.startLine}-${e.endLine}`;
export const excerptLabel = (e: Excerpt) => `${e.path} L${e.startLine}–${e.endLine}`;

export function parseExcerpt(s: string): Excerpt | null {
  const m = /^(.+):(\d{1,7})-(\d{1,7})$/.exec(s);
  const r = m && Excerpt.safeParse({ path: m[1], startLine: Number(m[2]), endLine: Number(m[3]) });
  return r && r.success ? r.data : null;
}

/** Excerpts from a repeated query parameter: invalid ones and duplicates dropped, at most the allowed number. */
export function parseExcerpts(raw: string | string[] | undefined): Excerpt[] {
  const out = new Map<string, Excerpt>();
  for (const s of raw === undefined ? [] : [raw].flat()) {
    const e = parseExcerpt(s);
    if (e) out.set(formatExcerpt(e), e);
  }
  return [...out.values()].slice(0, MAX_LESSON_EXCERPTS);
}

/** Why this set of excerpts can't make a lesson, or null. */
export function excerptsProblem(list: Excerpt[]): string | null {
  if (list.length === 0) return "Select some lines first.";
  if (list.length > MAX_LESSON_EXCERPTS) return `A lesson can combine at most ${MAX_LESSON_EXCERPTS} excerpts.`;
  const total = list.reduce((n, e) => n + e.endLine - e.startLine + 1, 0);
  return total > MAX_LESSON_LINES ? `A lesson can quote at most ${MAX_LESSON_LINES} lines in total (now ${total}).` : null;
}

/** The new-lesson page for these excerpts: the last one is the current selection, earlier ones are repeated `x`. */
export function newLessonHref(repo: { owner: string; repo: string; sha: string }, list: Excerpt[]): string {
  const last = list[list.length - 1];
  const q = new URLSearchParams({ owner: repo.owner, repo: repo.repo, sha: repo.sha });
  for (const e of list.slice(0, -1)) q.append("x", formatExcerpt(e));
  if (last) {
    q.set("path", last.path);
    q.set("start", String(last.startLine));
    q.set("end", String(last.endLine));
  }
  return `/explore/new?${q}`;
}

/**
 * validateCitations over several excerpts: a citation must name one of the files and lie inside an
 * excerpt of that file. With a single excerpt the path is implied. Ordered by excerpt, then line.
 */
export function validateLessonCitations(
  citations: { path?: string; startLine: number; endLine: number; note?: string }[],
  excerpts: (Excerpt & { totalLines: number })[],
): Citation[] {
  const seen = new Set<string>();
  return excerpts.flatMap((e) =>
    validateCitations(
      excerpts.length === 1 ? citations : citations.filter((c) => c.path === e.path),
      { path: e.path, totalLines: e.totalLines },
      { start: e.startLine, end: e.endLine },
    ).filter((c) => {
      const key = formatExcerpt(c);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  );
}

// ─── Search inside files (PW-22) ─────────────────────────────────────────────

export const MIN_SEARCH_CHARS = 3;
/** Text files without a language in LANG that are worth searching. */
const SEARCHABLE_EXT = /\.(txt|inc|cfg|conf|overlay|toml|ini|asn1?|proto|icf|sct|cmd|bb|bbappend|bbclass)$/i;

/** Source and text files small enough to fetch. Decided from the name, so a search never downloads images or archives. */
export function isSearchable(f: IndexedFile): boolean {
  return f.size > 0 && f.size <= MAX_FILE_BYTES && (languageFor(f.path) !== "text" || SEARCHABLE_EXT.test(f.path));
}

export type LineHit = { line: number; text: string };

/** Lines containing the text (case-insensitive, literal), 1-based, at most `max`; `total` counts all of them. */
export function searchLines(content: string, query: string, max = 5): { hits: LineHit[]; total: number } {
  const q = query.toLowerCase();
  const hits: LineHit[] = [];
  let total = 0;
  if (!q) return { hits, total };
  splitLines(content).forEach((l, i) => {
    if (!l.toLowerCase().includes(q)) return;
    total++;
    if (hits.length < max) hits.push({ line: i + 1, text: l.trim().slice(0, 200) });
  });
  return { hits, total };
}
