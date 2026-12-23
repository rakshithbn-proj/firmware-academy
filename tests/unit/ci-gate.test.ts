import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const gate = path.resolve("deploy/ci-gate.sh");
let root: string, server: string, onMain: string, offMain: string;

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "core.hooksPath=/dev/null", ...args], {
    cwd,
    encoding: "utf8",
  }).trim();

/** What sshd does for the restricted key: run the gate, with the client's command in the environment. */
const request = (command?: string) =>
  spawnSync("bash", [gate, server], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: root, NODE_ENV: "test", ...(command === undefined ? {} : { SSH_ORIGINAL_COMMAND: command }) },
  });

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "ci-gate-"));
  const origin = path.join(root, "origin");
  server = path.join(root, "server");
  mkdirSync(path.join(origin, "deploy"), { recursive: true });
  git(origin, "init", "-q", "-b", "main");
  writeFileSync(path.join(origin, "deploy/deploy.sh"), "#!/bin/sh\ngit rev-parse HEAD > ../deployed\n");
  chmodSync(path.join(origin, "deploy/deploy.sh"), 0o755);
  git(origin, "add", ".");
  git(origin, "commit", "-qm", "one");
  git(root, "clone", "-q", origin, server);
  // Pushed after the server cloned, so the gate must fetch.
  git(origin, "commit", "-q", "--allow-empty", "-m", "two");
  onMain = git(origin, "rev-parse", "HEAD");
  git(origin, "checkout", "-q", "-b", "other");
  git(origin, "commit", "-q", "--allow-empty", "-m", "not on main");
  offMain = git(origin, "rev-parse", "HEAD");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("deploy/ci-gate.sh (ADR-053)", () => {
  it("refuses everything except a deploy of a commit on main", () => {
    const refused = [undefined, "", "bash", "id", `deploy ${onMain}; id`, `deploy ${onMain} x`, `deploy ${onMain}\nid`, "deploy main", "deploy $(id)", ` deploy ${onMain}`];
    for (const command of [...refused, `deploy ${offMain}`, `deploy ${"0".repeat(40)}`]) {
      const r = request(command);
      expect(r.status, String(command)).toBe(126);
      expect(r.stderr).toContain("refused");
    }
    expect(existsSync(path.join(root, "deployed"))).toBe(false);
  });

  it("deploys a commit on main", () => {
    const r = request(`deploy ${onMain}`);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(readFileSync(path.join(root, "deployed"), "utf8").trim()).toBe(onMain);
  });
});
