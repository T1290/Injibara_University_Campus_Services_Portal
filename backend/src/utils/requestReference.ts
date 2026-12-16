import crypto from "node:crypto";

export const REQUEST_REFERENCE_PREFIX = "INU";
export const MAX_REFERENCE_GENERATION_ATTEMPTS = 5;

export interface ReferenceGenerationOptions {
  now?: Date;
  /** Injectable for deterministic tests; defaults to crypto.randomInt. */
  randomInt?: (min: number, max: number) => number;
}

/**
 * Human-readable reference: INU-<year>-<six digits>, e.g. INU-2026-014205.
 * Uniqueness is guaranteed by the database unique constraint plus a retry
 * on reference collisions (see createWithUniqueReference).
 */
export function generateRequestReference(options: ReferenceGenerationOptions = {}): string {
  const now = options.now ?? new Date();
  const randomInt = options.randomInt ?? crypto.randomInt;
  const year = now.getUTCFullYear();
  const sequence = randomInt(0, 1_000_000);

  return `${REQUEST_REFERENCE_PREFIX}-${year}-${String(sequence).padStart(6, "0")}`;
}

/**
 * Detects a Prisma P2002 unique-constraint error that concerns the request
 * reference column. Other unique conflicts (for example email) are not retried.
 */
export function isReferenceCollision(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;

  const candidate = error as { code?: unknown; meta?: { target?: unknown } };
  if (candidate.code !== "P2002") return false;

  const target = candidate.meta?.target;
  if (Array.isArray(target)) {
    return target.some((entry) => String(entry).toLowerCase().includes("reference"));
  }
  if (typeof target === "string") {
    return target.toLowerCase().includes("reference");
  }

  return false;
}

/**
 * Runs a create operation with a generated reference, retrying only when the
 * database rejects the reference as a duplicate. The request reference is never
 * reused once persisted (BR-01).
 */
export async function createWithUniqueReference<T>(
  create: (reference: string) => Promise<T>,
  options: ReferenceGenerationOptions & { maxAttempts?: number } = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? MAX_REFERENCE_GENERATION_ATTEMPTS;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const reference = generateRequestReference(options);
    try {
      return await create(reference);
    } catch (error) {
      if (!isReferenceCollision(error)) throw error;
      lastError = error;
    }
  }

  throw lastError ?? new Error("Unable to generate a unique request reference");
}
