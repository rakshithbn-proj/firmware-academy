import { testDatabaseUrl } from "./test-db-url";

process.env.DATABASE_URL = testDatabaseUrl();
process.env.SESSION_SECRET ??= "integration-test-session-secret-0123456789";
process.env.APP_PASSWORD_HASH ??= "scrypt:placeholder";
process.env.AI_MOCK = "1";
