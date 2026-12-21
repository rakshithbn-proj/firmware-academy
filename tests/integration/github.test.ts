import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createSourceLesson, getSourceLesson, listSourceLessons } from "@/lib/db/queries/sources";
import { createThread, getThread } from "@/lib/db/queries/chat";
import { findRepoFiles, getSavedRepo, listSavedRepos, removeSavedRepo, saveRepo } from "@/lib/db/queries/repos";
import { resetEnvCache } from "@/lib/env";
import { loadThreadExcerpt } from "@/lib/github/excerpt";
import { clearListingCache, getSourceFile, GitHubError, listPath, repoLicense, resolveRepo } from "@/lib/github/client";
import { createFakeGitHub, FAKE_SHA, UART_C } from "../support/fake-github.mjs";
import { closeDb, freshDb } from "../support/db";

const server = createFakeGitHub();
const saved = { api: process.env.GITHUB_API_URL, raw: process.env.GITHUB_RAW_URL };

beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  process.env.GITHUB_API_URL = `http://127.0.0.1:${port}`;
  process.env.GITHUB_RAW_URL = `http://127.0.0.1:${port}/raw`;
  resetEnvCache();
});
afterAll(async () => {
  process.env.GITHUB_API_URL = saved.api;
  process.env.GITHUB_RAW_URL = saved.raw;
  resetEnvCache();
  server.close();
  await closeDb();
});
beforeEach(async () => {
  clearListingCache();
  await freshDb();
});

describe("GitHub client", () => {
  it("pins the default branch to a commit SHA", async () => {
    expect(await resolveRepo("acme", "firmware")).toMatchObject({ sha: FAKE_SHA, ref: "main", defaultBranch: "main" });
  });

  it("maps 404 and rate limiting to readable errors", async () => {
    await expect(resolveRepo("acme", "missing")).rejects.toMatchObject({ status: 404 });
    await expect(resolveRepo("acme", "limited")).rejects.toThrow(/rate limit/);
  });

  it("lists directories (dirs first) and recognises files", async () => {
    const root = await listPath("acme", "firmware", FAKE_SHA, "");
    expect(root.kind === "dir" && root.entries.map((e) => e.name)).toEqual(["src", "LICENSE", "README.md"]);
    expect((await listPath("acme", "firmware", FAKE_SHA, "src/uart.c")).kind).toBe("file");
  });

  it("fetches files once and serves them from the database afterwards", async () => {
    const first = await getSourceFile("acme", "firmware", FAKE_SHA, "src/uart.c");
    expect(first.content).toBe(UART_C);
    server.close(); // still served: from the source_file cache
    const again = await getSourceFile("acme", "firmware", FAKE_SHA, "src/uart.c");
    expect(again.content).toBe(UART_C);
    await new Promise<void>((r) => server.listen(Number(new URL(process.env.GITHUB_API_URL!).port), "127.0.0.1", r));
  });

  it("reads the licence at the pinned commit, and degrades instead of failing (PW-19)", async () => {
    expect(await repoLicense("acme", "firmware", FAKE_SHA)).toEqual({ kind: "spdx", spdx: "MIT", name: "MIT License", path: "LICENSE" });
    expect(await repoLicense("acme", "firmware", "f".repeat(40))).toEqual({ kind: "none" });
    expect(await repoLicense("acme", "limited", FAKE_SHA)).toBeNull();
  });

  it("refuses binary files", async () => {
    await expect(getSourceFile("acme", "firmware", FAKE_SHA, "src/blob.bin")).rejects.toBeInstanceOf(GitHubError);
  });
});

describe("source lessons", () => {
  it("stores and lists lessons with citations", async () => {
    const id = await createSourceLesson({
      owner: "acme",
      repo: "firmware",
      sha: FAKE_SHA,
      path: "src/uart.c",
      startLine: 9,
      endLine: 15,
      title: "Polled transmit",
      bodyMd: "Waits for TXE.",
      citations: [{ path: "src/uart.c", startLine: 9, endLine: 15 }],
      origin: "manual",
    });
    expect((await getSourceLesson(id))?.citations).toEqual([{ path: "src/uart.c", startLine: 9, endLine: 15 }]);
    expect((await listSourceLessons()).map((l) => l.title)).toEqual(["Polled transmit"]);
  });
});

describe("repository-grounded tutor threads (PW-18)", () => {
  const src = { owner: "acme", repo: "firmware", sha: FAKE_SHA, path: "src/uart.c", startLine: 9, endLine: 15 };

  it("loads the exact excerpt and a prompt block that pins the commit", async () => {
    const ex = await loadThreadExcerpt(src);
    expect(ex?.lines).toEqual(UART_C.split("\n").slice(8, 15));
    expect(ex?.context).toContain(FAKE_SHA);
    expect(ex?.context).toContain("src/uart.c");
    expect(ex?.context).toMatch(/untrusted/i);
    expect(await loadThreadExcerpt({ ...src, startLine: 900, endLine: 905 })).toBeNull();
  });

  it("stores the pinned source on the thread", async () => {
    const t = await createThread("About uart.c", null, src);
    expect((await getThread(t.id))?.source).toEqual(src);
    expect((await getThread((await createThread("plain")).id))?.source).toBeNull();
  });
});

describe("repository registry (PW-22)", () => {
  const v = { owner: "acme", repo: "firmware", sha: FAKE_SHA, ref: "main", description: "Fixture firmware" };

  it("indexes every file at the commit with the README excerpt, and re-saving replaces the index", async () => {
    const id = await saveRepo(v);
    const saved = await getSavedRepo("acme", "firmware");
    expect(saved).toMatchObject({
      id,
      sha: FAKE_SHA,
      fileCount: 5,
      truncated: false,
      readmePath: "README.md",
      readmeExcerpt: "Fixture repository.",
    });
    expect(await findRepoFiles(id, "uart")).toEqual(["src/uart.c"]);
    expect(await findRepoFiles(id, ".c")).toEqual(["src/gpio.c", "src/uart.c"]);

    expect(await saveRepo(v)).toBe(id);
    expect(await listSavedRepos()).toHaveLength(1);
    expect(await findRepoFiles(id, "README")).toEqual(["README.md"]);

    await removeSavedRepo(id);
    expect(await getSavedRepo("acme", "firmware")).toBeNull();
    expect(await findRepoFiles(id, "uart")).toEqual([]);
  });

  it("fails cleanly when GitHub refuses, saving nothing", async () => {
    await expect(saveRepo({ ...v, repo: "limited" })).rejects.toBeInstanceOf(GitHubError);
    expect(await listSavedRepos()).toEqual([]);
  });
});
