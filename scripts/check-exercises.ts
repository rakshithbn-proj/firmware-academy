// Compile and run exercises without a database: the solution must pass every check (also with
// sanitizers) and the starter must compile and fail. The integration suite does the same for all of them.
//   npx tsx scripts/check-exercises.ts [slug...]
import { seedExercises } from "../src/lib/db/seed/exercises-content";
import { runJob } from "../runner/lib.mjs";

type Job = { status: string; passed: number; total: number; output: string };
const run = runJob as (j: { code: string; tests: string; language?: "c" | "cpp"; sanitize?: boolean }) => Promise<Job>;

async function main() {
  const wanted = process.argv.slice(2);
  const missing = wanted.filter((s) => !seedExercises.some((e) => e.slug === s));
  if (missing.length) throw new Error(`no such exercise: ${missing.join(", ")}`);
  let bad = 0;
  for (const e of seedExercises.filter((x) => !wanted.length || wanted.includes(x.slug))) {
    const job = { tests: e.tests, language: e.language };
    const sol = await run({ ...job, code: e.solution });
    const san = await run({ ...job, code: e.solution, sanitize: true });
    const st = await run({ ...job, code: e.starter });
    const problems = [
      sol.status !== "passed" && `solution ${sol.status}\n${sol.output}`,
      /warning:/.test(sol.output) && `solution compiles with warnings\n${sol.output}`,
      sol.total < 4 && `only ${sol.total} checks`,
      (san.status !== "passed" || san.total !== sol.total) && `sanitizers: ${san.status}\n${san.output}`,
      (st.status !== "failed" || st.passed >= st.total) && `starter ${st.status}\n${st.output}`,
    ].filter(Boolean);
    console.log(`${problems.length ? "FAIL" : "ok  "} ${e.slug}: ${sol.passed}/${sol.total}, starter ${st.passed}/${st.total}`);
    for (const p of problems) console.log(p);
    if (problems.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(2);
});
