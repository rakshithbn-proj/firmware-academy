// Compile-and-run core of the runner. Node built-ins only; imported by server.mjs and tests.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const MAX_OUTPUT = 16 * 1024;
const COMPILE_TIMEOUT_MS = 15_000;
export const RUN_TIMEOUT_MS = Number(process.env.RUNNER_TIMEOUT_MS ?? 3_000);
const COMMON = ["-O1", "-Wall", "-Wextra", "-fno-strict-aliasing", "-o", "prog"];
/** The learner's file, the harness file and the compile command per language. C++ harnesses include solution.hpp. */
const LANGUAGES = {
  c: { code: "solution.c", tests: "tests.c", cc: process.env.RUNNER_CC ?? "gcc", args: ["-std=c11", ...COMMON, "solution.c", "tests.c", "-lm"] },
  cpp: {
    code: "solution.hpp",
    tests: "tests.cpp",
    cc: process.env.RUNNER_CXX ?? "g++",
    args: ["-std=c++20", "-fno-exceptions", "-fno-rtti", ...COMMON, "tests.cpp"],
  },
};

/** Launcher that applies a syscall allowlist to the submitted program (confine.c). Set in the image; required there. */
const confine = () => process.env.RUNNER_CONFINE;

// Sanitizer mode: stop at the first error. Leak checking needs ptrace, which the sandbox forbids. The caps keep the shadow heap inside the container limit.
// Strict flex arrays: otherwise the last array in a struct is exempt from bounds checks.
const SANITIZE = ["-g", "-fstrict-flex-arrays=3", "-fsanitize=address,undefined", "-fno-sanitize-recover=all"];
const SANITIZE_ENV = {
  ASAN_OPTIONS: "detect_leaks=0:quarantine_size_mb=8:max_allocation_size_mb=64:allocator_may_return_null=1:print_legend=0",
  UBSAN_OPTIONS: "print_stacktrace=1",
};
const SANITIZER_REPORT = /ERROR: AddressSanitizer|runtime error: /;

/** Run a command (argv, no shell) with limits; resolves with exit info and capped output. */
function run(cmd, args, { cwd, timeoutMs, limits, env = {} }) {
  return new Promise((resolve) => {
    const prlimitArgs = [
      `--cpu=${limits.cpuSec}`,
      // ASan reserves terabytes of address space, so in sanitizer mode the container limit bounds memory instead.
      ...(limits.memBytes === undefined ? [] : [`--as=${limits.memBytes}`]),
      `--fsize=${limits.fileBytes}`,
      // RLIMIT_NPROC counts every process/thread of the user, not just this child's, so it is only
      // applied where no child process is needed (the submitted program). gcc must spawn cc1/as/ld.
      ...(limits.nproc === undefined ? [] : [`--nproc=${limits.nproc}`]),
      "--core=0",
      "--",
      cmd,
      ...args,
    ];
    const child = spawn("prlimit", prlimitArgs, {
      cwd,
      detached: true, // own process group, so a timeout kills every descendant
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin", LANG: "C", ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let truncated = false;
    const take = (chunk) => {
      if (out.length >= MAX_OUTPUT) {
        truncated = true;
        return;
      }
      out += chunk.toString("utf8");
      if (out.length > MAX_OUTPUT) {
        out = out.slice(0, MAX_OUTPUT);
        truncated = true;
      }
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        /* already gone */
      }
    }, timeoutMs);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, timedOut, output: truncated ? out + "\n[output truncated]" : out });
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ code: -1, signal: null, timedOut: false, output: String(err) });
    });
  });
}

/** Count PASS/FAIL lines printed by the test harness. */
export function parseResults(output) {
  const lines = output.split("\n");
  const passed = lines.filter((l) => l.startsWith("PASS ")).length;
  const failed = lines.filter((l) => l.startsWith("FAIL ")).length;
  return { passed, total: passed + failed };
}

export async function runJob({ code, tests, language = "c", sanitize = false }) {
  const lang = LANGUAGES[language];
  const dir = await mkdtemp(path.join(process.env.RUNNER_WORKDIR ?? tmpdir(), "job-"));
  try {
    await writeFile(path.join(dir, lang.code), code);
    await writeFile(path.join(dir, lang.tests), tests);
    const compile = await run(
      lang.cc,
      sanitize ? [...SANITIZE, ...lang.args] : lang.args,
      { cwd: dir, timeoutMs: COMPILE_TIMEOUT_MS, limits: { cpuSec: 10, memBytes: 512 * 1024 * 1024, fileBytes: 16 * 1024 * 1024 } },
    );
    if (compile.timedOut) return { status: "compile_error", passed: 0, total: 0, output: "Compilation timed out." };
    if (compile.code !== 0) return { status: "compile_error", passed: 0, total: 0, output: compile.output };
    const launcher = confine();
    const exec = await run(launcher ?? "./prog", launcher ? ["./prog"] : [], {
      cwd: dir,
      timeoutMs: RUN_TIMEOUT_MS,
      limits: { cpuSec: 2, memBytes: sanitize ? undefined : 64 * 1024 * 1024, fileBytes: 1024 * 1024, nproc: 1 },
      env: sanitize ? SANITIZE_ENV : {},
    });
    const { passed, total } = parseResults(exec.output);
    const warnings = compile.output.trim() ? `Compiler warnings:\n${compile.output}\n` : "";
    if (exec.timedOut || exec.signal === "SIGXCPU" || exec.signal === "SIGKILL")
      return { status: "timeout", passed, total, output: `${warnings}${exec.output}\nTimed out (limit ${RUN_TIMEOUT_MS / 1000}s).` };
    if (sanitize && exec.code !== 0 && SANITIZER_REPORT.test(exec.output)) {
      const report = exec.output.split("Shadow bytes around")[0].trimEnd();
      return { status: "runtime_error", passed, total, output: `${warnings}${report}\nStopped by the memory and undefined-behaviour checks.` };
    }
    if (exec.signal || (exec.code !== 0 && total === 0))
      return { status: "runtime_error", passed, total, output: `${warnings}${exec.output}\nProgram crashed (${exec.signal ?? `exit ${exec.code}`}).` };
    const status = total > 0 && passed === total && exec.code === 0 ? "passed" : "failed";
    return { status, passed, total, output: warnings + exec.output };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

