// node read.mjs <pictures folder> [lesson-slug...]: one cold reader per lesson folder, each in its own process. Exits 1 if a screen is lost.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [shots, ...only] = process.argv.slice(2);
if (!shots) throw new Error("usage: node read.mjs <pictures folder> [lesson-slug...]");
const brief = fs.readFileSync(path.join(import.meta.dirname, "reader.md"), "utf8");
const reports = path.join(shots, "reports");
fs.mkdirSync(reports, { recursive: true });
const lessons = only.length ? only : fs.readdirSync(shots).filter((d) => d !== "reports" && fs.statSync(path.join(shots, d)).isDirectory());

// No project notes, memory, settings, skills or tools except reading this one folder: that's what makes the reader cold.
const args = ["-p", "--system-prompt", "You read pictures of a lesson and report on them exactly as asked.", "--restricted", "--tools", "Read"];
args.push("--allowedTools", "Read", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence");
const env = { ...process.env };
delete env.CLAUDECODE;
delete env.CLAUDE_CODE_ENTRYPOINT;

function read(lesson) {
  const cwd = path.join(shots, lesson);
  const pictures = fs.readdirSync(cwd).filter((f) => f.endsWith(".png")).sort();
  return new Promise((resolve, reject) => {
    const reader = spawn("claude", args, { cwd, env, stdio: ["pipe", "pipe", "inherit"] });
    let report = "";
    reader.stdout.on("data", (d) => (report += d));
    reader.on("error", reject);
    reader.on("close", (code) => {
      fs.writeFileSync(path.join(reports, `${lesson}.md`), report);
      // The table at the end: | screen | verdict |
      const rows = report.split("\n").filter((l) => /^\|.*\b(clear|slowed|lost)\b/.test(l));
      if (code || !rows.length) return reject(new Error(`${lesson}: no report (exit ${code}) ${report.trim().slice(0, 200)}`));
      resolve({ lesson, rows, lost: rows.filter((r) => /\blost\b[^|]*\|\s*$/.test(r)).length });
    });
    reader.stdin.end(`${brief}\n\nThe pictures are in the current folder: ${pictures.join(" ")}\nYour final message is the whole report.`);
  });
}

const results = await Promise.allSettled(lessons.map(read));
for (const r of results) {
  if (r.status === "rejected") console.log(`\nFAILED ${r.reason.message}`);
  else console.log(`\n${r.value.lesson}: ${r.value.lost} lost\n${r.value.rows.join("\n")}`);
}
if (!results.length || results.some((r) => r.status === "rejected" || r.value.lost)) process.exitCode = 1;
