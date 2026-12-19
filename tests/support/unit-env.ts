// Deterministic, fake env for unit tests. No network, no real secrets.
process.env.DATABASE_URL ??= "postgres://fa:password@localhost:5432/unused";
process.env.SESSION_SECRET ??= "unit-test-session-secret-0123456789abcdef";
process.env.APP_PASSWORD_HASH ??= "scrypt:placeholder";
process.env.AI_MOCK = "1";
