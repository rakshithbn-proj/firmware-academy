import "../../scripts/load-env";

/** The integration-test database. Never the dev/prod database. */
export function testDatabaseUrl(): string {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) {
    throw new Error("DATABASE_URL_TEST is not set. Run `bash scripts/dev-setup.sh` or set it in CI.");
  }
  return url;
}
