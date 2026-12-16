import type { RequestHandler } from "express";
import { ApiError } from "../utils/apiError";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKET_ENTRIES = 10_000;

function cleanupExpired(now: number): void {
  if (buckets.size < MAX_BUCKET_ENTRIES) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  return (req, res, next) => {
    const now = Date.now();
    cleanupExpired(now);

    const key = `${options.keyPrefix}:${req.ip ?? "unknown"}`;
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    current.count += 1;
    if (current.count > options.max) {
      const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      next(new ApiError(429, "RATE_LIMITED", "Too many attempts. Please try again later."));
      return;
    }

    next();
  };
}
