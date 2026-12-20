import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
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

function url(name: string, fallback: string): string {
  const raw = optional(name, fallback).replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Environment variable ${name} must be a valid absolute URL`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Environment variable ${name} must use http or https`);
  }
  return raw;
}

/** Comma-separated list of explicitly allowed origins (never a wildcard). */
function urlList(name: string, fallback: string): string[] {
  const values = optional(name, fallback)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (values.length === 0) {
    throw new Error(`Environment variable ${name} must contain at least one origin`);
  }

  const origins = values.map((value) => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error(`Environment variable ${name} must contain valid absolute URLs`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Environment variable ${name} must use http or https`);
    }
    return parsed.origin;
  });

  return [...new Set(origins)];
}

const mailModeRaw = optional("MAIL_MODE", "").toLowerCase();
const mailMode = mailModeRaw || (process.env.SMTP_HOST ? "smtp" : "console");
if (mailMode !== "console" && mailMode !== "smtp" && mailMode !== "ethereal") {
  throw new Error("MAIL_MODE must be 'console', 'ethereal' or 'smtp'");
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
  passwordResetTokenTtlMinutes: int("PASSWORD_RESET_TOKEN_TTL_MINUTES", 20),
  temporaryPasswordTtlHours: int("TEMPORARY_PASSWORD_TTL_HOURS", 72),
  frontendUrl: url("FRONTEND_URL", "http://localhost:5173"),
  mailMode,
  smtpHost: optional("SMTP_HOST", ""),
  smtpPort: int("SMTP_PORT", 587),
  smtpSecure: optional("SMTP_SECURE", "false") === "true",
  smtpUser: optional("SMTP_USER", ""),
  smtpPass: optional("SMTP_PASS", optional("SMTP_PASSWORD", "")),
  smtpFrom: optional("SMTP_FROM", "INU CampServe <no-reply@inu.edu.et>"),
  corsOrigins: urlList("CORS_ORIGIN", "http://localhost:5173"),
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
