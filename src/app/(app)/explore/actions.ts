"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aiErrorMessage } from "@/lib/ai/errors";
import { explainSource } from "@/lib/ai/features";
import { requireSession } from "@/lib/auth/session";
import { removeSavedRepo, saveRepo } from "@/lib/db/queries/repos";
import { createSourceLesson, deleteSourceLesson } from "@/lib/db/queries/sources";
import { aiMode } from "@/lib/env";
import { GitHubError, getSourceFile, resolveRepo } from "@/lib/github/client";
import {
  clampRange,
  languageFor,
  MAX_EXCERPT_LINES,
  numberLines,
  OwnerRepo,
  parseRepoInput,
  RepoPath,
  Sha,
  splitLines,
  validateCitations,
} from "@/lib/github/source";

export type FormState = { error?: string; message?: string };

export async function openRepoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  const parsed = parseRepoInput(String(formData.get("repo") ?? ""));
  if (!parsed) return { error: "Enter owner/repo or a github.com URL." };
  const q = new URLSearchParams();
  if (parsed.ref) q.set("ref", parsed.ref);
  if (parsed.path) q.set("path", parsed.path);
  redirect(`/explore/${parsed.owner}/${parsed.repo}${q.size ? `?${q}` : ""}`);
}

const Target = z.object({
  owner: OwnerRepo,
  repo: OwnerRepo,
  sha: Sha,
  path: RepoPath.min(1),
  start: z.coerce.number().int().positive(),
  end: z.coerce.number().int().positive(),
});

async function loadExcerpt(formData: FormData) {
  const t = Target.parse(Object.fromEntries(["owner", "repo", "sha", "path", "start", "end"].map((k) => [k, formData.get(k)])));
  const file = await getSourceFile(t.owner, t.repo, t.sha, t.path);
  const lines = splitLines(file.content);
  const range = clampRange(lines.length, t.start, t.end);
  if (!range) throw new GitHubError("That line range is outside the file.", 400);
  if (range.end - range.start + 1 > MAX_EXCERPT_LINES) throw new GitHubError(`Select at most ${MAX_EXCERPT_LINES} lines.`, 400);
  return { ...t, ...range, lines };
}

export async function createManualLessonAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  const title = z.string().trim().min(3, "Give the lesson a title.").max(200).safeParse(formData.get("title"));
  if (!title.success) return { error: title.error.issues[0].message };
  const notes = z
    .string()
    .max(50_000)
    .parse(formData.get("notes") ?? "");
  let id: number;
  try {
    const x = await loadExcerpt(formData);
    id = await createSourceLesson({
      owner: x.owner,
      repo: x.repo,
      sha: x.sha,
      path: x.path,
      startLine: x.start,
      endLine: x.end,
      title: title.data,
      bodyMd: notes,
      citations: [{ path: x.path, startLine: x.start, endLine: x.end }],
      origin: "manual",
    });
  } catch (err) {
    if (err instanceof GitHubError) return { error: err.message };
    throw err;
  }
  revalidatePath("/explore");
  redirect(`/explore/lessons/${id}`);
}

export async function createAiLessonAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  if (aiMode() === "off") return { error: "AI is unavailable on this server. Write the lesson yourself below." };
  let id: number;
  try {
    const x = await loadExcerpt(formData);
    const excerpt = x.lines.slice(x.start - 1, x.end);
    const out = await explainSource({
      owner: x.owner,
      repo: x.repo,
      sha: x.sha,
      path: x.path,
      language: languageFor(x.path),
      start: x.start,
      end: x.end,
      numbered: numberLines(excerpt, x.start),
    });
    // Only citations that point inside the excerpt survive; the whole excerpt is always cited first.
    const cited = validateCitations(out.citations, { path: x.path, totalLines: x.lines.length }, { start: x.start, end: x.end });
    id = await createSourceLesson({
      owner: x.owner,
      repo: x.repo,
      sha: x.sha,
      path: x.path,
      startLine: x.start,
      endLine: x.end,
      title: out.title.trim().slice(0, 200) || `${x.path} lines ${x.start}–${x.end}`,
      bodyMd: out.markdown,
      citations: [
        { path: x.path, startLine: x.start, endLine: x.end },
        ...cited.filter((c) => !(c.startLine === x.start && c.endLine === x.end)),
      ],
      origin: "ai",
    });
  } catch (err) {
    if (err instanceof GitHubError) return { error: err.message };
    return { error: aiErrorMessage(err) };
  }
  revalidatePath("/explore");
  redirect(`/explore/lessons/${id}`);
}

export async function deleteSourceLessonAction(formData: FormData) {
  await requireSession();
  await deleteSourceLesson(z.coerce.number().int().positive().parse(formData.get("id")));
  revalidatePath("/explore");
  redirect("/explore");
}

/**
 * Save a repository and index it (PW-22). With `latest`, re-resolve the branch first; otherwise index
 * the commit being viewed. Either way the index is pinned to one SHA.
 */
export async function saveRepoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  const t = z
    .object({ owner: OwnerRepo, repo: OwnerRepo, sha: Sha, ref: z.string().min(1).max(100), latest: z.literal("1").optional() })
    .safeParse(
      Object.fromEntries(["owner", "repo", "sha", "ref", "latest"].flatMap((k) => (formData.has(k) ? [[k, formData.get(k)]] : []))),
    );
  if (!t.success) return { error: "Invalid repository." };
  let target = { ...t.data, description: null as string | null };
  try {
    const info = await resolveRepo(t.data.owner, t.data.repo, t.data.latest ? undefined : t.data.sha);
    target = { ...target, description: info.description, ...(t.data.latest ? { sha: info.sha, ref: info.ref } : {}) };
    await saveRepo(target);
  } catch (err) {
    if (err instanceof GitHubError) return { error: err.message };
    throw err;
  }
  revalidatePath("/explore");
  redirect(`/explore/${target.owner}/${target.repo}?${new URLSearchParams({ sha: target.sha, ref: target.ref })}`);
}

export async function removeRepoAction(formData: FormData) {
  await requireSession();
  await removeSavedRepo(z.coerce.number().int().positive().parse(formData.get("id")));
  revalidatePath("/explore");
}
