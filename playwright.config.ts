import { defineConfig, devices } from "@playwright/test";
import "./scripts/load-env";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;
// E2E runs against the TEST database (reset + seeded in global setup), never the dev DB.
const databaseUrl = process.env.DATABASE_URL_TEST ?? "";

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
  projects: [{ name: "mobile-chromium", use: { ...devices["Pixel 7"] } }],
  webServer: {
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
    },
  },
});
