import { AuditAction, type PasswordRecoveryStatus, type Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { ROLE_CODES } from "../constants/roles";
import { passwordRecoveryRepository } from "../repositories/passwordRecovery.repository";
import { recordAudit } from "./audit.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type { RecoveryListQuery, RecoveryUpdateInput } from "../validators/recovery.validator";

/** Re-submissions inside this window reuse the open request and its notification. */
const DEDUPE_WINDOW_MS = 10 * 60_000;
const OPEN_STATUSES: PasswordRecoveryStatus[] = ["PENDING", "UNDER_REVIEW"];

const ALLOWED_TRANSITIONS: Record<PasswordRecoveryStatus, PasswordRecoveryStatus[]> = {
  PENDING: ["UNDER_REVIEW", "APPROVED", "REJECTED", "COMPLETED"],
  UNDER_REVIEW: ["APPROVED", "REJECTED", "COMPLETED"],
  APPROVED: ["COMPLETED", "REJECTED"],
  REJECTED: [],
  COMPLETED: [],
};

export function previewMessage(message: string, max = 120): string {
  const compact = message.replace(/\s+/g, " ").trim();
  return compact.length > max ? `${compact.slice(0, max - 1)}…` : compact;
}

interface RecoveryRequester {
  id: string;
  fullName: string;
  email: string;
  universityId: string | null;
}

/**
 * Persists a recovery message and notifies every active SYSTEM_ADMIN.
 * Runs inside the caller's transaction. Deliberately bypasses per-user
 * notification preferences: administrative/security notices are mandatory.
 * Re-submissions within the dedupe window update the open request instead of
 * creating a second request or a duplicate notification.
 */
export async function createRecoveryRequest(
  tx: Prisma.TransactionClient,
  input: { requester: RecoveryRequester; identifier: string; message: string },
) {
  const existing = await tx.passwordRecoveryRequest.findFirst({
    where: {
      requesterUserId: input.requester.id,
      status: { in: OPEN_STATUSES },
      createdAt: { gte: new Date(Date.now() - DEDUPE_WINDOW_MS) },
    },
    orderBy: { createdAt: "desc" },
  });

  if (existing) {
    return tx.passwordRecoveryRequest.update({
      where: { id: existing.id },
      data: { message: input.message, submittedIdentifier: input.identifier },
    });
  }

  const created = await tx.passwordRecoveryRequest.create({
    data: {
      requesterUserId: input.requester.id,
      submittedIdentifier: input.identifier,
      message: input.message,
    },
  });

  const administrators = await tx.user.findMany({
    where: {
      status: "ACTIVE",
      archivedAt: null,
      roles: { some: { isActive: true, role: { code: ROLE_CODES.SYSTEM_ADMIN } } },
    },
    select: { id: true },
  });

  let primaryNotificationId: string | null = null;
  for (const administrator of administrators) {
    const notification = await tx.notification.create({
      data: {
        userId: administrator.id,
        type: "PASSWORD_RECOVERY_REQUESTED",
        title: "Password recovery request",
        message: `${input.requester.fullName} (${input.requester.universityId ?? "University ID unavailable"}) requested password recovery: ${previewMessage(input.message)}`,
        payload: {
          recoveryRequestId: created.id,
          url: "/workspace/password-recovery",
          requesterName: input.requester.fullName,
          requesterUniversityId: input.requester.universityId,
        },
      },
    });
    primaryNotificationId = primaryNotificationId ?? notification.id;
  }

  if (primaryNotificationId) {
    return tx.passwordRecoveryRequest.update({
      where: { id: created.id },
      data: { notificationId: primaryNotificationId },
    });
  }
  return created;
}

export async function listRecoveryRequests(query: RecoveryListQuery) {
  const where: Prisma.PasswordRecoveryRequestWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.q) {
    where.OR = [
      { message: { contains: query.q, mode: "insensitive" } },
      { submittedIdentifier: { contains: query.q, mode: "insensitive" } },
      { requester: { fullName: { contains: query.q, mode: "insensitive" } } },
      { requester: { universityId: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  const { page, pageSize, skip, take } = toPagination(query);
  const [items, total] = await Promise.all([
    passwordRecoveryRepository.list(where, skip, take),
    passwordRecoveryRepository.count(where),
  ]);
  return buildPaginatedData(items, page, pageSize, total);
}

export async function getRecoveryRequest(id: string) {
  const recoveryRequest = await passwordRecoveryRepository.findById(id);
  if (!recoveryRequest) {
    throw new ApiError(404, "RECOVERY_REQUEST_NOT_FOUND", "Password recovery request was not found");
  }
  return { recoveryRequest };
}

export async function updateRecoveryRequest(
  adminUserId: string,
  id: string,
  input: RecoveryUpdateInput,
  meta: RequestMeta,
) {
  const existing = await prisma.passwordRecoveryRequest.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "RECOVERY_REQUEST_NOT_FOUND", "Password recovery request was not found");
  }

  if (
    input.status !== existing.status &&
    !ALLOWED_TRANSITIONS[existing.status].includes(input.status)
  ) {
    throw new ApiError(
      409,
      "INVALID_RECOVERY_STATUS_TRANSITION",
      `Cannot move a request from ${existing.status} to ${input.status}`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.passwordRecoveryRequest.update({
      where: { id },
      data: {
        status: input.status,
        ...(input.note !== undefined ? { resolutionNote: input.note } : {}),
        ...(input.status !== existing.status ? { handledByUserId: adminUserId } : {}),
      },
    });

    await recordAudit(tx, {
      actorUserId: adminUserId,
      targetUserId: existing.requesterUserId,
      action: AuditAction.PASSWORD_RECOVERY_REQUEST_UPDATED,
      entityType: "PasswordRecoveryRequest",
      entityId: id,
      description: `Password recovery request ${existing.status} → ${input.status}`,
      oldValues: { status: existing.status },
      newValues: { status: input.status, note: input.note ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return getRecoveryRequest(id);
}
