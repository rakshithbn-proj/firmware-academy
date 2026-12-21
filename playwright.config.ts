import { defineConfig, devices } from "@playwright/test";
import "./scripts/load-env";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;
// E2E runs against the TEST database (reset + seeded in global setup), never the dev DB.
const databaseUrl = process.env.DATABASE_URL_TEST ?? "";
// The isolated C runner (runner/server.mjs) on the host, with a throwaway token. Needs gcc.
const RUNNER_PORT = PORT + 90;
const RUNNER_TOKEN = "e2e-runner-token-not-secret";
// A local fake of api.github.com / raw.githubusercontent.com (tests/support/fake-github.mjs).
const GITHUB_PORT = PORT + 91;
const github = { GITHUB_API_URL: `http://127.0.0.1:${GITHUB_PORT}`, GITHUB_RAW_URL: `http://127.0.0.1:${GITHUB_PORT}/raw` };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 30_000,
  use: {
    baseURL,
    trace: "off",
    ...devices["Pixel 7"],
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
      testIgnore: /ai-off\.spec\.ts/,
    },
    // PW-15: the read-only page sweep (overflow, navigation, axe) at a small phone (dark) and a desktop width.
    // The full suite runs once, at Pixel 7: its specs share one test database (ADR-036).
    {
      name: "small-phone",
      // Dark mode here, so both themes get the contrast check.
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 640 }, colorScheme: "dark" },
      testMatch: /responsive\.spec\.ts/,
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
      testMatch: /responsive\.spec\.ts/,
    },
    // Same build, second server with no API key and no mock: verifies graceful AI-unavailable mode.
    {
      name: "ai-off",
      use: { ...devices["Pixel 7"], baseURL: `http://localhost:${PORT + 1}` },
      testMatch: /ai-off\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: "node runner/server.mjs",
      url: `http://127.0.0.1:${RUNNER_PORT}/health`,
      timeout: 30_000,
      reuseExistingServer: false,
      env: { RUNNER_PORT: String(RUNNER_PORT), RUNNER_TOKEN },
    },
    {
      command: `node tests/support/fake-github.mjs ${GITHUB_PORT}`,
      url: `http://127.0.0.1:${GITHUB_PORT}/health`,
      timeout: 30_000,
      reuseExistingServer: false,
    },
    {
      // CI builds in a separate step; locally build first.
      command: process.env.CI ? `npm run start -- -p ${PORT}` : `npm run build && npm run start -- -p ${PORT}`,
      url: `${baseURL}/api/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: databaseUrl,
        AI_MOCK: "1",
        INSECURE_COOKIES: "1",
        AI_MONTHLY_BUDGET_USD: "5",
        RUNNER_URL: `http://127.0.0.1:${RUNNER_PORT}`,
        RUNNER_TOKEN,
        ...github,
      },
    },
    {
      command: `npm run start -- -p ${PORT + 1}`,
      url: `http://localhost:${PORT + 1}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: databaseUrl,
        AI_MOCK: "0",
        ANTHROPIC_API_KEY: "",
        INSECURE_COOKIES: "1",
        ...github,
      },
    },
  ],
});
