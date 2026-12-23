import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedExercises } from "@/lib/db/seed/exercises-content";
import { drills } from "@/lib/learning/drill-bank";
import { referenceCode } from "@/lib/learning/drills";
import { parseResults, runJob } from "../../runner/lib.mjs";

type Job = { status: string; passed: number; total: number; output: string };
const run = runJob as (j: { code: string; tests: string; language?: "c" | "cpp"; sanitize?: boolean }) => Promise<Job>;

// Submitted programs run under the same syscall allowlist as in the runner image.
const binDir = mkdtempSync(path.join(tmpdir(), "confine-"));
beforeAll(() => {
  const bin = path.join(binDir, "confine");
  execFileSync("gcc", ["-O2", "-Wall", "-Wextra", "-Werror", "-fPIE", "-pie", "-o", bin, "runner/confine.c"]);
  process.env.RUNNER_CONFINE = bin;
});
afterAll(() => {
  delete process.env.RUNNER_CONFINE;
  rmSync(binDir, { recursive: true, force: true });
});

// Each job compiles in its own directory, so these run a few at a time. The timing-sensitive tests below stay sequential.
describe.concurrent("exercise bank against the real compiler", () => {
  for (const e of seedExercises) {
    it(`${e.slug}: solution passes every check, starter compiles and fails`, async () => {
      const sol = await run({ code: e.solution, tests: e.tests, language: e.language });
      expect(sol.output).not.toMatch(/warning:/);
      expect(sol).toMatchObject({ status: "passed" });
      expect(sol.total).toBeGreaterThanOrEqual(4);
      const clean = await run({ code: e.solution, tests: e.tests, language: e.language, sanitize: true });
      expect(clean, clean.output).toMatchObject({ status: "passed", total: sol.total });
      const st = await run({ code: e.starter, tests: e.tests, language: e.language });
      expect(st.status, st.output).toBe("failed");
      expect(st.passed).toBeLessThan(st.total);
    }, 30_000);
  }
});

describe.concurrent("runnable interview drills against the real compiler (PW-30)", () => {
  for (const d of drills.filter((x) => x.code)) {
    it(`${d.slug}: the model answer passes as shown, the starter compiles and fails`, async () => {
      const { starter, tests } = d.code!;
      const names = [...tests.matchAll(/CHECK(?:_EQ)?\("([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(names).size).toBe(names.length);
      const sol = await run({ code: referenceCode(d), tests });
      expect(sol, sol.output).toMatchObject({ status: "passed", total: names.length });
      expect(sol.output).not.toMatch(/warning:/);
      const clean = await run({ code: referenceCode(d), tests, sanitize: true });
      expect(clean, clean.output).toMatchObject({ status: "passed", total: names.length });
      const st = await run({ code: starter, tests });
      expect(st.status, st.output).toBe("failed");
    }, 30_000);
  }
});

describe("runner safety limits", () => {
  const tests = "int f(void);\nint main(void){ return f(); }\n";
  it("kills infinite loops", async () => {
    const r = await run({ code: "int f(void){ for(;;){} }", tests });
    expect(r.status).toBe("timeout");
  }, 20_000);
  it("reports crashes", async () => {
    const r = await run({ code: "int f(void){ volatile int *p = 0; return *p; }", tests });
    expect(r.status).toBe("runtime_error");
  }, 20_000);
  it("reports compile errors with compiler output", async () => {
    const r = await run({ code: "int f(void){ return }", tests });
    expect(r.status).toBe("compile_error");
    expect(r.output).toContain("error");
  });
  it("compiles C++20 with exceptions disabled, reporting errors against solution.hpp", async () => {
    const r = await run({ language: "cpp", code: "inline int f() { throw 1; }", tests: '#include "solution.hpp"\nint main() { return f(); }\n' });
    expect(r.status).toBe("compile_error");
    expect(r.output).toMatch(/solution\.hpp:1.*exception handling disabled/);
  }, 20_000);
  it("caps runaway output", async () => {
    const r = await run({ code: '#include <stdio.h>\nint f(void){ for(int i=0;i<1000000;i++) puts("spam"); return 0; }', tests });
    expect(r.output.length).toBeLessThan(17 * 1024 + 200);
  }, 20_000);
  it("parses PASS/FAIL lines", () => {
    expect(parseResults("PASS a\nFAIL b: x\nnoise\nPASS c\n")).toEqual({ passed: 2, total: 3 });
  });
});

describe("syscall allowlist (PW-26)", () => {
  const tests = '#include <stdio.h>\nint probe(void);\nint main(void){ printf(probe() ? "PASS denied\\n" : "FAIL allowed\\n"); return 0; }\n';
  const denied: Record<string, [string, string]> = {
    "socket()": ["#include <sys/socket.h>", "socket(AF_INET, SOCK_STREAM, 0)"],
    "kill() of another process": ["#include <signal.h>\n#include <unistd.h>", "kill(getppid(), 0)"],
    "exec of another program": ["#include <unistd.h>", 'execl("/bin/echo", "echo", (char *)0)'],
    "creating a file": ["#include <fcntl.h>", 'open("x", O_CREAT | O_WRONLY, 0600)'],
    "ptrace()": ["#include <sys/ptrace.h>", "ptrace(PTRACE_TRACEME, 0, 0, 0)"],
    "fork()": ["#include <unistd.h>", "fork()"],
  };
  for (const [name, [headers, expr]] of Object.entries(denied)) {
    it(`refuses ${name}`, async () => {
      const code = `#define _GNU_SOURCE\n#include <errno.h>\n${headers}\nint probe(void){ return (${expr}) == -1 && errno == EPERM; }`;
      expect(await run({ code, tests })).toMatchObject({ status: "passed" });
    }, 20_000);
  }
  it("still lets a program abort itself", async () => {
    const r = await run({ code: "#include <stdlib.h>\nint probe(void){ abort(); }", tests });
    expect(r.output).toContain("SIGABRT");
  }, 20_000);
});

describe("sanitizer mode (PW-26)", () => {
  it("names the bug and the line in the learner's file", async () => {
    const e = seedExercises.find((x) => x.slug === "fix-frame-parser")!;
    const r = await run({ code: e.starter, tests: e.tests, sanitize: true });
    expect(r.status).toBe("runtime_error");
    expect(r.output).toMatch(/solution\.c:\d+:\d+: runtime error: index 8 out of bounds/);
    expect(r.output).not.toContain("Shadow bytes");
  }, 20_000);
});

describe("runner HTTP service", () => {
  let proc: ChildProcess;
  const port = 18000 + Math.floor(Math.random() * 1000);
  const token = "test-runner-token-0123456789";
  beforeAll(async () => {
    proc = spawn("node", ["runner/server.mjs"], { env: { ...process.env, RUNNER_PORT: String(port), RUNNER_TOKEN: token }, stdio: "ignore" });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) return;
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("runner did not start");
  });
  afterAll(() => proc?.kill());

  it("rejects requests without the token", async () => {
    const res = await fetch(`http://127.0.0.1:${port}/run`, { method: "POST", body: "{}" });
    expect(res.status).toBe(401);
  });
  it("runs a job with the token", async () => {
    const e = seedExercises[0];
    const res = await fetch(`http://127.0.0.1:${port}/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ code: e.solution, tests: e.tests }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "passed" });
  }, 20_000);
  it("rejects an unknown language", async () => {
    const res = await fetch(`http://127.0.0.1:${port}/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code: "", tests: "", language: "rust" }),
    });
    expect(res.status).toBe(400);
  });
  it("rejects oversized bodies", async () => {
    const res = await fetch(`http://127.0.0.1:${port}/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code: "x".repeat(200 * 1024), tests: "" }),
    }).catch(() => null);
    expect(res === null || res.status === 413).toBe(true);
  });
});
