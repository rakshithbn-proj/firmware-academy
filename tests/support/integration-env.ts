import { vi } from "vitest";
import { testDatabaseUrl } from "./test-db-url";

process.env.DATABASE_URL = testDatabaseUrl();
process.env.SESSION_SECRET ??= "integration-test-session-secret-0123456789";
process.env.APP_PASSWORD_HASH ??= "scrypt:placeholder";
process.env.AI_MOCK = "1";

// Requests have no real cookies in vitest: serve them from the test jar (see tests/support/session.ts).
vi.mock("next/headers", async () => {
  const { fakeCookies } = await import("./session");
  return {
    cookies: async () => fakeCookies,
    headers: async () => new Headers({ "user-agent": "vitest" }),
  };
});
