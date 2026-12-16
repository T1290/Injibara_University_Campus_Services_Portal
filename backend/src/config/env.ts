import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing requiredenvironment variable: ${name}`);
  }
  return value.trim();
}

function optional(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : fallback;
}

function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer`);
  }
  return parsed;
}

export const env = {
  nodeEnv: optional("NODE_ENV", "development"),
  port: int("PORT", 4000),
  apiPrefix: optional("API_PREFIX", "/api/v1"),
  databaseUrl: required("DATABASE_URL"),
  jwtAccessSecret: required("JWT_ACCESS_SECRET"),
  jwtAccessExpiresIn: optional("JWT_ACCESS_EXPIRES_IN", "1d"),
  bcryptSaltRounds: int("BCRYPT_SALT_ROUNDS", 12),
  passwordResetCodeTtlMinutes: int("PASSWORD_RESET_CODE_TTL_MINUTES", 15),
  passwordResetCodeLength: int("PASSWORD_RESET_CODE_LENGTH", 8),
  corsOrigin: optional("CORS_ORIGIN", "http://localhost:5173"),
  uploadDir: optional("UPLOAD_DIR", "uploads"),
  maxUploadSizeBytes: int("MAX_UPLOAD_SIZE_BYTES", 5 * 1024 * 1024),
  allowedUploadMimeTypes: optional(
    "ALLOWED_UPLOAD_MIME_TYPES",
    "image/jpeg,image/png,application/pdf",
  )
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean),
  authRateLimitWindowMs: int("AUTH_RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000),
  authRateLimitMax: int("AUTH_RATE_LIMIT_MAX", 20),
} as const;

export const isProduction = env.nodeEnv === "production";
