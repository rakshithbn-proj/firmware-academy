// Writes docs/CURRICULUM.md (lessons) and docs/curriculum-coverage-matrix.md (concepts and practice).
// `npm run coverage` to regenerate; `npm run coverage -- --check` exits 1 if either file is stale (CI).
import { readFileSync, writeFileSync } from "node:fs";
import { buildCoverageDoc } from "../src/lib/db/seed/coverage-doc";
import { buildCoverageMatrix } from "../src/lib/db/seed/coverage-matrix";

const outputs: [string, string][] = [
  ["docs/CURRICULUM.md", buildCoverageDoc()],
  ["docs/curriculum-coverage-matrix.md", buildCoverageMatrix()],
];
const check = process.argv.includes("--check");
let stale = false;
for (const [target, doc] of outputs) {
  if (check) {
    let current = "";
    try {
      current = readFileSync(target, "utf8");
    } catch {
      /* missing */
    }
    if (current !== doc) {
      console.error(`${target} is out of date. Run \`npm run coverage\` and commit the result.`);
      stale = true;
    } else console.log(`${target} is up to date.`);
  } else {
    writeFileSync(target, doc);
    console.log(`wrote ${target}`);
  }
}
if (stale) process.exit(1);
