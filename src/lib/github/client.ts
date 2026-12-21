import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { sourceFiles } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { type IndexedFile, looksLikeText, MAX_FILE_BYTES, parseLicenseResponse, parseTreeResponse, type RepoLicense } from "./source";

export class GitHubError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 15_000;

function headers(withToken: boolean): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "firmware-academy-source-explorer",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = env().GITHUB_TOKEN;
  if (withToken && token) h.Authorization = `Bearer ${token}`;
  return h;
}

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function api<T>(path: string): Promise<T> {
  const get = (withToken: boolean) =>
    fetch(`${env().GITHUB_API_URL}${path}`, { headers: headers(withToken), cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  let res: Response;
  try {
    res = await get(true);
    if (res.status === 401 && env().GITHUB_TOKEN) {
      // A revoked or mistyped token shouldn't break public browsing: retry anonymously.
      console.warn("[github] GITHUB_TOKEN was rejected (401); retrying without it. Fix or remove the token.");
      res = await get(false);
    }
  } catch {
    throw new GitHubError("GitHub could not be reached. Try again later.");
  }
  if (res.status === 404) throw new GitHubError("Not found on GitHub (check the owner, repository and path).", 404);
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const when = reset ? ` until ${new Date(reset * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "";
    throw new GitHubError(`GitHub's rate limit was reached${when}. A GITHUB_TOKEN raises it.`, 429);
  }
  if (!res.ok) throw new GitHubError(`GitHub returned an error (${res.status}).`);
  return (await res.json()) as T;
}

export type RepoInfo = { owner: string; repo: string; description: string | null; defaultBranch: string; sha: string; ref: string };

/** Resolve a branch, tag or commit (default: the default branch) to an immutable commit SHA. */
export async function resolveRepo(owner: string, repo: string, ref?: string): Promise<RepoInfo> {
  const meta = await api<{ description: string | null; default_branch: string; private?: boolean }>(`/repos/${owner}/${repo}`);
  if (meta.private) throw new GitHubError("Only public repositories can be explored.", 403);
  const target = ref || meta.default_branch;
  const commit = await api<{ sha: string }>(`/repos/${owner}/${repo}/commits/${encodeURIComponent(target)}`);
  return { owner, repo, description: meta.description, defaultBranch: meta.default_branch, sha: commit.sha, ref: target };
}

export type DirEntry = { name: string; path: string; type: "dir" | "file" | "other"; size: number };
export type Listing = { kind: "dir"; entries: DirEntry[] } | { kind: "file"; size: number };

// Directory listings at a commit SHA never change: keep a small in-process cache.
const listingCache = new Map<string, Listing>();
const LISTING_CACHE_MAX = 300;

export async function listPath(owner: string, repo: string, sha: string, path: string): Promise<Listing> {
  const key = `${owner}/${repo}@${sha}:${path}`;
  const hit = listingCache.get(key);
  if (hit) return hit;
  const raw = await api<unknown>(`/repos/${owner}/${repo}/contents/${encodePath(path)}?ref=${sha}`);
  let listing: Listing;
  if (Array.isArray(raw)) {
    const entries = (raw as { name: string; path: string; type: string; size: number }[])
      .map(
        (e) =>
          ({
            name: e.name,
            path: e.path,
            size: e.size ?? 0,
            type: e.type === "dir" ? "dir" : e.type === "file" ? "file" : "other",
          }) as DirEntry,
      )
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : b.type === "dir" ? 1 : 0));
    listing = { kind: "dir", entries };
  } else {
    listing = { kind: "file", size: (raw as { size?: number }).size ?? 0 };
  }
  if (listingCache.size >= LISTING_CACHE_MAX) listingCache.delete(listingCache.keys().next().value!);
  listingCache.set(key, listing);
  return listing;
}

/** File content at a pinned commit, cached in Postgres forever (it can never change). */
export async function getSourceFile(owner: string, repo: string, sha: string, path: string): Promise<{ content: string; size: number }> {
  const [cached] = await db()
    .select({ content: sourceFiles.content, size: sourceFiles.size })
    .from(sourceFiles)
    .where(and(eq(sourceFiles.owner, owner), eq(sourceFiles.repo, repo), eq(sourceFiles.sha, sha), eq(sourceFiles.path, path)))
    .limit(1);
  if (cached) return cached;

  let res: Response;
  try {
    res = await fetch(`${env().GITHUB_RAW_URL}/${owner}/${repo}/${sha}/${encodePath(path)}`, {
      headers: { "User-Agent": "firmware-academy-source-explorer" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GitHubError("GitHub could not be reached. Try again later.");
  }
  if (res.status === 404) throw new GitHubError("File not found at this commit.", 404);
  if (!res.ok) throw new GitHubError(`GitHub returned an error (${res.status}).`);
  const declared = Number(res.headers.get("content-length"));
  if (declared > MAX_FILE_BYTES) throw new GitHubError(`File is too large to view here (over ${MAX_FILE_BYTES / 1024} KB).`, 413);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_FILE_BYTES) throw new GitHubError(`File is too large to view here (over ${MAX_FILE_BYTES / 1024} KB).`, 413);
  const content = buf.toString("utf8");
  if (!looksLikeText(content)) throw new GitHubError("This looks like a binary file.", 415);
  await db().insert(sourceFiles).values({ owner, repo, sha, path, content, size: buf.length }).onConflictDoNothing();
  return { content, size: buf.length };
}

// A licence at a commit SHA never changes either.
const licenseCache = new Map<string, RepoLicense>();

/**
 * The repository's licence file at the pinned commit (PW-19). `null` when GitHub can't be asked
 * (network, rate limit): attribution is then shown as unknown rather than blocking the page.
 */
export async function repoLicense(owner: string, repo: string, sha: string): Promise<RepoLicense | null> {
  const key = `${owner}/${repo}@${sha}`;
  const hit = licenseCache.get(key);
  if (hit) return hit;
  let lic: RepoLicense;
  try {
    lic = parseLicenseResponse(await api<unknown>(`/repos/${owner}/${repo}/license?ref=${sha}`));
  } catch (err) {
    if (!(err instanceof GitHubError)) throw err;
    if (err.status !== 404) return null;
    lic = { kind: "none" };
  }
  if (licenseCache.size >= LISTING_CACHE_MAX) licenseCache.delete(licenseCache.keys().next().value!);
  licenseCache.set(key, lic);
  return lic;
}

/** For tests. */
/** Every file path at a commit, in one call (PW-22). */
export async function repoTree(owner: string, repo: string, sha: string): Promise<{ files: IndexedFile[]; truncated: boolean }> {
  return parseTreeResponse(await api<unknown>(`/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`));
}

export function clearListingCache() {
  listingCache.clear();
  licenseCache.clear();
}
