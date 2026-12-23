import { spawn, type ChildProcess } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedExercises } from "@/lib/db/seed/exercises-content";
import { parseResults, runJob } from "../../runner/lib.mjs";

type Job = { status: string; passed: number; total: number; output: string };
const run = runJob as (j: { code: string; tests: string; language?: "c" | "cpp" }) => Promise<Job>;

describe("exercise bank against the real compiler", () => {
  for (const e of seedExercises) {
    it(`${e.slug}: solution passes every check, starter compiles and fails`, async () => {
      const sol = await run({ code: e.solution, tests: e.tests, language: e.language });
      expect(sol.output).not.toMatch(/warning:/);
      expect(sol).toMatchObject({ status: "passed" });
      expect(sol.total).toBeGreaterThanOrEqual(4);
      const st = await run({ code: e.starter, tests: e.tests, language: e.language });
      expect(st.status, st.output).toBe("failed");
      expect(st.passed).toBeLessThan(st.total);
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
