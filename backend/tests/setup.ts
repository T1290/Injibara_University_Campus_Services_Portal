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

// Integration tests run only when TEST_DATABASE_URL points at a dedicated test database.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
} else {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://placeholder:placeholder@localhost:5432/inu_campserve?schema=public";
}
