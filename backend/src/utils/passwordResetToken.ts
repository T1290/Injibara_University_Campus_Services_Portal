import crypto from "node:crypto";

/** 256 bits of entropy, URL-safe for use inside the emailed link. */
export function generatePasswordResetToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * The database stores only this hash. A fast hash is appropriate here because
 * the token already has high entropy (unlike a human-chosen password).
 */
export function hashPasswordResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function passwordResetTokenExpiry(ttlMinutes: number): Date {
  return new Date(Date.now() + ttlMinutes * 60_000);
}

export function buildPasswordResetUrl(frontendUrl: string, token: string): string {
  const base = frontendUrl.replace(/\/+$/, "");
  return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}
