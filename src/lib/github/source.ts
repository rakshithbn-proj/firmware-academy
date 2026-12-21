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
