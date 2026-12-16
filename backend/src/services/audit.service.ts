import { type AuditAction, type Prisma } from "@prisma/client";
import type { DbClient } from "../types/database";

export type AuditDb = DbClient;

export interface AuditInput {
  actorUserId?: string | null;
  targetUserId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  description?: string | null;
  /** Sanitized before persistence; may be any serialisable value. */
  oldValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

type SanitizedJson =
  | string
  | number
  | boolean
  | null
  | SanitizedJson[]
  | { [key: string]: SanitizedJson };

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|secret|token|authorization|codehash|reset_?code|otp|jwt|cookie|api[_-]?key|credential)/i;
const MAX_DEPTH = 5;
const MAX_ARRAY_ITEMS = 50;
const MAX_STRING_LENGTH = 500;
const MAX_DESCRIPTION_LENGTH = 2000;

function sanitizeValue(value: unknown, depth: number): SanitizedJson | undefined {
  if (value === null || value === undefined) return null;
  if (depth > MAX_DEPTH) return "[MAX_DEPTH]";

  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)}...[TRUNCATED]`
      : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();

  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, depth + 1) ?? null);
    if (value.length > MAX_ARRAY_ITEMS) items.push("[TRUNCATED]");
    return items;
  }

  if (typeof value === "object") {
    const result: { [key: string]: SanitizedJson } = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry === undefined) continue;
      result[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? "[REDACTED]"
        : (sanitizeValue(entry, depth + 1) ?? null);
    }
    return result;
  }

  return undefined;
}

/**
 * Produces JSON-safe audit metadata with secret-bearing keys redacted, deep
 * structures bounded, and long strings truncated.
 */
export function sanitizeAuditMetadata(value: unknown): Prisma.InputJsonValue | undefined {
  const sanitized = sanitizeValue(value, 0);
  if (sanitized === undefined || sanitized === null) return undefined;
  return sanitized as Prisma.InputJsonValue;
}

/**
 * Writes an audit record. Callers must never pass passwords, tokens, reset
 * codes or other secrets; metadata is additionally sanitized here as defence
 * in depth.
 */
export async function recordAudit(db: AuditDb, input: AuditInput): Promise<void> {
  const description = input.description
    ? input.description.slice(0, MAX_DESCRIPTION_LENGTH)
    : null;

  await db.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      targetUserId: input.targetUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      description,
      oldValues: sanitizeAuditMetadata(input.oldValues),
      newValues: sanitizeAuditMetadata(input.newValues),
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    },
  });
}
