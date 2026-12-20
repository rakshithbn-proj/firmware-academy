// Writes docs/CURRICULUM.md from the curriculum, content/lessons and the quiz banks.
// `npm run coverage` to regenerate; `npm run coverage -- --check` exits 1 if the file is stale (CI).
import { readFileSync, writeFileSync } from "node:fs";
import { buildCoverageDoc } from "../src/lib/db/seed/coverage-doc";

const target = "docs/CURRICULUM.md";
const doc = buildCoverageDoc();
if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(target, "utf8");
  } catch {
    /* missing */
  }
  if (current !== doc) {
    console.error(`${target} is out of date. Run \`npm run coverage\` and commit the result.`);
    process.exit(1);
  }
  console.log(`${target} is up to date.`);
} else {
  writeFileSync(target, doc);
  console.log(`wrote ${target}`);
}
