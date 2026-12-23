import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { getSourceFile, GitHubError, repoTree } from "@/lib/github/client";
import { findFiles, isSearchable, type LineHit, MAX_FILE_BYTES, pickReadme, readmeExcerpt, searchLines } from "@/lib/github/source";
import { db } from "../client";
import { repoFiles, savedRepos, sourceFiles } from "../schema";

const INSERT_CHUNK = 1000;

/**
 * Save a repository and index it at a pinned commit (PW-22): every file path from GitHub's recursive
 * tree (one API call) and the README's opening prose (one more, cached in Postgres like any file).
 * Saving again re-indexes at the commit given. Throws GitHubError.
 */
export async function saveRepo(v: { owner: string; repo: string; sha: string; ref: string; description: string | null }, now = new Date()) {
  await requireSession();
  const { files, truncated } = await repoTree(v.owner, v.repo, v.sha);
  const readmePath = pickReadme(files.map((f) => f.path));
  let excerpt: string | null = null;
  const readme = readmePath ? files.find((f) => f.path === readmePath) : undefined;
  if (readmePath && readme && readme.size <= MAX_FILE_BYTES) {
    excerpt = readmeExcerpt((await getSourceFile(v.owner, v.repo, v.sha, readmePath)).content) || null;
  }
  return db().transaction(async (tx) => {
    const values = { ...v, readmePath, readmeExcerpt: excerpt, fileCount: files.length, truncated, indexedAt: now };
    const [row] = await tx
      .insert(savedRepos)
      .values(values)
      .onConflictDoUpdate({ target: [savedRepos.owner, savedRepos.repo], set: values })
      .returning({ id: savedRepos.id });
    await tx.delete(repoFiles).where(eq(repoFiles.repoId, row.id));
    for (let i = 0; i < files.length; i += INSERT_CHUNK) {
      await tx.insert(repoFiles).values(files.slice(i, i + INSERT_CHUNK).map((f) => ({ repoId: row.id, path: f.path, size: f.size })));
    }
    return row.id;
  });
}

export async function listSavedRepos() {
  await requireSession();
  return db().select().from(savedRepos).orderBy(desc(savedRepos.indexedAt), desc(savedRepos.id));
}

export async function getSavedRepo(owner: string, repo: string) {
  await requireSession();
  const [row] = await db()
    .select()
    .from(savedRepos)
    .where(and(eq(savedRepos.owner, owner), eq(savedRepos.repo, repo)))
    .limit(1);
  return row ?? null;
}

export async function removeSavedRepo(id: number) {
  await requireSession();
  await db().delete(savedRepos).where(eq(savedRepos.id, id));
}

/** Search a saved repository's file index by name (see findFiles). */
export async function findRepoFiles(repoId: number, query: string, limit = 50) {
  await requireSession();
  const rows = await db().select({ path: repoFiles.path }).from(repoFiles).where(eq(repoFiles.repoId, repoId)).orderBy(asc(repoFiles.path));
  return findFiles(
    rows.map((r) => r.path),
    query,
    limit,
  );
}

/** New files one search may download, how many at a time, and when it stops starting new ones. */
const SEARCH_FETCH = 80;
const SEARCH_PARALLEL = 8;
const SEARCH_DEADLINE_MS = 20_000;
const SEARCH_MAX_FILES = 50;

// Files GitHub can't serve as text at a commit stay that way: don't spend a search's budget on them again.
const unreadable = new Set<string>();
const UNREADABLE_MAX = 5000;

export type ContentSearch = {
  files: { path: string; hits: LineHit[]; total: number }[];
  /** True when more files match than are shown. */
  more: boolean;
  searched: number;
  /** Searchable files under the folder. */
  total: number;
  /** Why some files could not be fetched this time. */
  error: string | null;
};

/**
 * Search inside a saved repository's files at its indexed commit, under one folder (PW-22). Files come
 * from the permanent cache; up to `fetchLimit` files that aren't in it yet are downloaded first, so
 * repeating a search covers more of a large folder. Literal and case-insensitive.
 */
export async function searchRepoContents(
  repo: { id: number; owner: string; repo: string; sha: string },
  folder: string,
  query: string,
  fetchLimit = SEARCH_FETCH,
): Promise<ContentSearch> {
  await requireSession();
  const prefix = folder ? `${folder}/` : "";
  const indexed = await db()
    .select({ path: repoFiles.path, size: repoFiles.size })
    .from(repoFiles)
    .where(and(eq(repoFiles.repoId, repo.id), sql`starts_with(${repoFiles.path}, ${prefix})`))
    .orderBy(asc(repoFiles.path));
  const searchable = indexed.filter(isSearchable).map((f) => f.path);

  const inFolder = and(
    eq(sourceFiles.owner, repo.owner),
    eq(sourceFiles.repo, repo.repo),
    eq(sourceFiles.sha, repo.sha),
    sql`starts_with(${sourceFiles.path}, ${prefix})`,
  );
  const cached = new Set((await db().select({ path: sourceFiles.path }).from(sourceFiles).where(inFolder)).map((r) => r.path));
  const key = (p: string) => `${repo.owner}/${repo.repo}@${repo.sha}:${p}`;
  const queue = searchable.filter((p) => !cached.has(p) && !unreadable.has(key(p))).slice(0, fetchLimit);

  let error: string | null = null;
  const stopAt = Date.now() + SEARCH_DEADLINE_MS;
  const worker = async () => {
    while (!error && Date.now() < stopAt) {
      const path = queue.shift();
      if (path === undefined) return;
      try {
        await getSourceFile(repo.owner, repo.repo, repo.sha, path);
        cached.add(path);
      } catch (err) {
        if (!(err instanceof GitHubError)) throw err;
        if (![404, 413, 415].includes(err.status)) error = err.message;
        else if (unreadable.size < UNREADABLE_MAX) unreadable.add(key(path));
      }
    }
  };
  await Promise.all(Array.from({ length: SEARCH_PARALLEL }, worker));

  const rows = await db()
    .select({ path: sourceFiles.path, content: sourceFiles.content })
    .from(sourceFiles)
    .where(and(inFolder, sql`position(lower(${query}) in lower(${sourceFiles.content})) > 0`))
    .orderBy(asc(sourceFiles.path))
    .limit(SEARCH_MAX_FILES + 1);
  return {
    files: rows
      .slice(0, SEARCH_MAX_FILES)
      .map((r) => ({ path: r.path, ...searchLines(r.content, query) }))
      .filter((f) => f.total > 0), // a query can't span lines
    more: rows.length > SEARCH_MAX_FILES,
    searched: searchable.filter((p) => cached.has(p)).length,
    total: searchable.length,
    error,
  };
}
