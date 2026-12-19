import dotenv from "dotenv";

// Optional local test env file (gitignored). Shell environment takes precedence.
dotenv.config({ path: ".env.test" });

process.env.NODE_ENV = "test";
process.env.BCRYPT_SALT_ROUNDS = process.env.BCRYPT_SALT_ROUNDS ?? "4";
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET ?? "test-only-jwt-secret-change-me-please-1234567890";
process.env.JWT_ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN ?? "1h";
process.env.PASSWORD_RESET_CODE_TTL_MINUTES =
  process.env.PASSWORD_RESET_CODE_TTL_MINUTES ?? "15";
process.env.PASSWORD_RESET_CODE_LENGTH = process.env.PASSWORD_RESET_CODE_LENGTH ?? "8";
process.env.AUTH_RATE_LIMIT_MAX = process.env.AUTH_RATE_LIMIT_MAX ?? "1000";
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";

// Fail-closed test database protection.
// Integration tests may only run against an explicitly configured, dedicated
// test database. The development database is never used, even as a fallback.
const TEST_DB_ALLOW_LIST = (process.env.ALLOWED_TEST_DATABASES ?? "inu_campserve_test_ci,inu_campserve_test")
  .split(",")
  .map((name) => name.trim())
  .filter(Boolean);

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (testDatabaseUrl) {
  let databaseName = "";
  try {
    databaseName = new URL(testDatabaseUrl).pathname.replace(/^\//, "");
  } catch {
    throw new Error("TEST_DATABASE_URL is not a valid database URL - refusing to run tests.");
  }

  if (databaseName === "inu_campserve" || !TEST_DB_ALLOW_LIST.includes(databaseName)) {
    throw new Error(
      `Refusing to run tests against database "${databaseName}". ` +
        `Allowed test databases: ${TEST_DB_ALLOW_LIST.join(", ")}.`,
    );
  }

  process.env.DATABASE_URL = testDatabaseUrl;
} else {
  // No test database configured: integration suites skip themselves, and the
  // placeholder can never reach real data. DATABASE_URL is never inherited.
  process.env.DATABASE_URL =
    "postgresql://placeholder:placeholder@localhost:5432/inu_campserve_forbidden?schema=public";
}
