import { defineConfig } from "drizzle-kit";
import "./scripts/load-env";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "postgres://localhost/firmware_academy" },
  strict: true,
  verbose: true,
});
