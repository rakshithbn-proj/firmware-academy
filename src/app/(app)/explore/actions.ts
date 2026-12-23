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
  Excerpt,
  excerptLabel,
  excerptsProblem,
  formatExcerpt,
  languageFor,
  numberLines,
  OwnerRepo,
  parseRepoInput,
  Sha,
  splitLines,
  validateLessonCitations,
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

const Target = z.object({ owner: OwnerRepo, repo: OwnerRepo, sha: Sha, excerpts: z.array(Excerpt) });

/** The form's excerpts, checked against the real files at the commit. Throws GitHubError with a readable message. */
async function loadExcerpts(formData: FormData) {
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("excerpts")));
  } catch {
    raw = null;
  }
  const parsed = Target.safeParse({ owner: formData.get("owner"), repo: formData.get("repo"), sha: formData.get("sha"), excerpts: raw });
  if (!parsed.success) throw new GitHubError("That selection isn't valid. Go back and select the lines again.", 400);
  const t = parsed.data;
  const problem = excerptsProblem(t.excerpts);
  if (problem) throw new GitHubError(problem, 400);
  const excerpts = [];
  for (const e of t.excerpts) {
    const lines = splitLines((await getSourceFile(t.owner, t.repo, t.sha, e.path)).content);
    if (e.endLine > lines.length) throw new GitHubError(`${excerptLabel(e)} is outside the file.`, 400);
    excerpts.push({ ...e, totalLines: lines.length, lines: lines.slice(e.startLine - 1, e.endLine) });
  }
  return { owner: t.owner, repo: t.repo, sha: t.sha, refs: t.excerpts, excerpts };
}

/** The first excerpt fills the lesson's own columns, the others go into moreExcerpts. */
function lessonColumns(x: Awaited<ReturnType<typeof loadExcerpts>>) {
  const [first, ...more] = x.refs;
  return { owner: x.owner, repo: x.repo, sha: x.sha, ...first, moreExcerpts: more };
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
    const x = await loadExcerpts(formData);
    id = await createSourceLesson({
      ...lessonColumns(x),
      title: title.data,
      bodyMd: notes,
      citations: x.refs,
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
    const x = await loadExcerpts(formData);
    const out = await explainSource({
      owner: x.owner,
      repo: x.repo,
      sha: x.sha,
      excerpts: x.excerpts.map((e) => ({
        path: e.path,
        language: languageFor(e.path),
        startLine: e.startLine,
        endLine: e.endLine,
        numbered: numberLines(e.lines, e.startLine),
      })),
    });
    // Only citations that point inside an excerpt survive; the excerpts themselves always come first.
    const whole = new Set(x.refs.map(formatExcerpt));
    const cited = validateLessonCitations(out.citations, x.excerpts).filter((c) => !whole.has(formatExcerpt(c)));
    id = await createSourceLesson({
      ...lessonColumns(x),
      title: out.title.trim().slice(0, 200) || x.refs.map(excerptLabel).join(", ").slice(0, 200),
      bodyMd: out.markdown,
      citations: [...x.refs, ...cited],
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
