#!/usr/bin/env node
// Scans git-tracked (and staged) files for things that look like secrets. Exits 1 on findings.
// Run: npm run check:secrets   (also runs in CI)
import { execSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const PATTERNS = [
  ["Anthropic API key", /sk-ant-[a-zA-Z0-9_-]{20,}/],
  ["OpenAI-style key", /\bsk-(?:proj-)?[a-zA-Z0-9]{32,}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ["scrypt password hash", /scrypt[:$]\d+[:$]\d+[:$]\d+[:$][A-Za-z0-9+/=_-]{16,}[:$][A-Za-z0-9+/=_-]{32,}/],
  ["Postgres URL with non-placeholder password", /postgres(?:ql)?:\/\/[^:\s/]+:(?!fa_dev_password|password|postgres|change-me|CHANGE_ME|\$\{)[^@\s]{6,}@(?!localhost|127\.0\.0\.1|db[:/])/],
];

// Files that are allowed to mention patterns (this scanner, tests with fake fixtures).
const ALLOW = [/^scripts\/check-secrets\.mjs$/, /^tests\/.*fixtures?\//, /^package-lock\.json$/];
const FORBIDDEN_FILES = [/(^|\/)[^/]+\.env$/, /(^|\/)\.env(\.(?!example$)[^/]+)?$/, /\.pem$/, /\.key$/, /id_rsa/, /\.sql\.gz$/, /\.dump$/];

const files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

const findings = [];
for (const file of files) {
  if (FORBIDDEN_FILES.some((re) => re.test(file))) {
    findings.push(`${file}: forbidden file type for a public repo`);
    continue;
  }
  if (ALLOW.some((re) => re.test(file))) continue;
  let text;
  try {
    if (statSync(file).size > 2_000_000) continue;
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) findings.push(`${file}:${i + 1}: possible ${name}`);
    }
  });
}

if (findings.length) {
  console.error("Secret scan FAILED:\n" + findings.map((f) => "  - " + f).join("\n"));
  process.exit(1);
}
console.log(`Secret scan passed (${files.length} files).`);
