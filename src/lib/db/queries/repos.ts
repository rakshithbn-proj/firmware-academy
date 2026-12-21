import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { getSourceFile, repoTree } from "@/lib/github/client";
import { findFiles, MAX_FILE_BYTES, pickReadme, readmeExcerpt } from "@/lib/github/source";
import { db } from "../client";
import { repoFiles, savedRepos } from "../schema";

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
