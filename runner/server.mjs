// Firmware Academy code runner — compiles and runs untrusted C and C++ exercises.
//
// Defence in depth (see docs/EXECUTION.md):
//   1. Container: no network egress, read-only root fs, tmpfs work dir, all capabilities dropped,
//      no-new-privileges, non-root user, pids/memory/CPU limits (deploy/docker-compose.prod.yml).
//   2. Program: the submitted program runs under a syscall allowlist (confine.c): no sockets, processes, exec,
//      signals to others, or writable files.
//   3. Process: every compile and run has a wall-clock timeout, prlimit CPU/memory/file-size/process
//      limits, its own process group (killed as a whole), output capped, and a fresh temp directory.
//   4. Protocol: bearer token, JSON body size limit, one job at a time (queue), no shell interpolation.
//
// Node built-ins only. Run: RUNNER_TOKEN=... node runner/server.mjs
import { timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { runJob } from "./lib.mjs";

const PORT = Number(process.env.RUNNER_PORT ?? 8080);
const TOKEN = process.env.RUNNER_TOKEN ?? "";
const MAX_BODY = 128 * 1024;

if (process.env.RUNNER_CONFINE && !existsSync(process.env.RUNNER_CONFINE)) {
  console.error("RUNNER_CONFINE is set but the launcher is missing");
  process.exit(1);
}
if (!process.env.RUNNER_CONFINE) console.warn("RUNNER_CONFINE is not set: programs run without the syscall allowlist (development only)");
if (TOKEN.length < 16) {
  console.error("RUNNER_TOKEN must be set (at least 16 characters)");
  process.exit(1);
}

// One job at a time: the container is sized for a single learner.
let queue = Promise.resolve();
function enqueue(job) {
  const result = queue.then(() => runJob(job));
  queue = result.catch(() => {});
  return result;
}

function authorized(req) {
  const header = req.headers.authorization ?? "";
  const given = Buffer.from(header.startsWith("Bearer ") ? header.slice(7) : "");
  const want = Buffer.from(TOKEN);
  return given.length === want.length && timingSafeEqual(given, want);
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { status: "ok" });
  if (req.method !== "POST" || req.url !== "/run") return send(res, 404, { error: "not found" });
  if (!authorized(req)) return send(res, 401, { error: "unauthorized" });
  let size = 0;
  const chunks = [];
  req.on("data", (c) => {
    size += c.length;
    if (size > MAX_BODY) {
      send(res, 413, { error: "too large" });
      req.destroy();
    } else chunks.push(c);
  });
  req.on("end", async () => {
    if (res.headersSent) return;
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(res, 400, { error: "invalid json" });
    }
    if (typeof body?.code !== "string" || typeof body?.tests !== "string") return send(res, 400, { error: "code and tests required" });
    const language = body.language ?? "c";
    if (language !== "c" && language !== "cpp") return send(res, 400, { error: "unknown language" });
    try {
      send(res, 200, await enqueue({ code: body.code, tests: body.tests, language, sanitize: body.sanitize === true }));
    } catch (err) {
      console.error(err);
      send(res, 500, { error: "runner failure" });
    }
  });
});

server.listen(PORT, () => console.log(`runner listening on :${PORT}`));
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.close(() => process.exit(0)));
