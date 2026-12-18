import { AuditAction } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../config/db";
import { passwordResetRepository } from "../repositories/passwordReset.repository";
import { userRepository } from "../repositories/user.repository";
import { recordAudit } from "./audit.service";
import { sendPasswordResetEmail } from "./email.service";
import { createRecoveryRequest } from "./passwordRecovery.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { hashPassword } from "../utils/password";
import {
  buildPasswordResetUrl,
  generatePasswordResetToken,
  hashPasswordResetToken,
  passwordResetTokenExpiry,
} from "../utils/passwordResetToken";

/** Identical for existing, unknown and inactive accounts (no enumeration). */
export const GENERIC_RESET_REQUEST_MESSAGE =
  "If an active account matches, a reset link has been sent.";

interface TokenRecord {
  id: string;
  userId: string;
  usedAt: Date | null;
  expiresAt: Date;
  user: { id: string; email: string; status: string };
}

function tokenProblem(record: Pick<TokenRecord, "usedAt" | "expiresAt">) {
  if (record.usedAt) {
    return {
      code: "RESET_TOKEN_USED",
      message: "This password reset link has already been used. Request a new one.",
    };
  }
  if (record.expiresAt.getTime() <= Date.now()) {
    return {
      code: "RESET_TOKEN_EXPIRED",
      message: "This password reset link has expired. Request a new one.",
    };
  }
  return null;
}

async function loadTokenOrThrow(token: string): Promise<TokenRecord> {
  const record = await passwordResetRepository.findTokenByHash(
    hashPasswordResetToken(token),
  );
  if (!record) {
    throw new ApiError(
      400,
      "INVALID_RESET_TOKEN",
      "This password reset link is invalid. Request a new one.",
    );
  }
  const problem = tokenProblem(record);
  if (problem) throw new ApiError(400, problem.code, problem.message);
  return record;
}

/**
 * Creates a single-use token for the account, superseding any earlier link.
 * Only the SHA-256 hash is persisted; the raw token is returned for delivery.
 */
async function issueToken(
  userId: string,
  issuedByUserId: string | null,
  requestedIp: string | null,
) {
  const token = generatePasswordResetToken();
  const tokenHash = hashPasswordResetToken(token);
  const expiresAt = passwordResetTokenExpiry(env.passwordResetTokenTtlMinutes);

  await prisma.$transaction(async (tx) => {
    await passwordResetRepository.invalidateActiveTokensForUser(tx, userId);
    await passwordResetRepository.createToken(tx, {
      userId,
      tokenHash,
      expiresAt,
      requestedIp,
      issuedByUserId,
    });
  });

  return {
    token,
    expiresAt,
    resetUrl: buildPasswordResetUrl(env.frontendUrl, token),
  };
}

/**
 * Self-service recovery by university email or university ID. The response is
 * identical whether or not the account exists or is active.
 */
export async function requestPasswordReset(
  input: { email?: string; universityId?: string; message?: string } & RequestMeta,
) {
  const user = input.email
    ? await userRepository.findByEmailWithRoles(input.email)
    : input.universityId
      ? await userRepository.findByUniversityIdWithRoles(input.universityId)
      : null;

  if (user && user.status === "ACTIVE") {
    const token = generatePasswordResetToken();
    const tokenHash = hashPasswordResetToken(token);
    const expiresAt = passwordResetTokenExpiry(env.passwordResetTokenTtlMinutes);
    const resetUrl = buildPasswordResetUrl(env.frontendUrl, token);
    const identifier = input.email ?? input.universityId ?? "";
    const message =
      input.message?.trim() || "Password recovery requested (no message provided).";

    await prisma.$transaction(async (tx) => {
      await passwordResetRepository.invalidateActiveTokensForUser(tx, user.id);
      await passwordResetRepository.createToken(tx, {
        userId: user.id,
        tokenHash,
        expiresAt,
        requestedIp: input.ipAddress ?? null,
        issuedByUserId: null,
      });

      await recordAudit(tx, {
        actorUserId: user.id,
        targetUserId: user.id,
        action: AuditAction.PASSWORD_RESET_REQUESTED,
        entityType: "User",
        entityId: user.id,
        description: "Password reset link requested",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      });

      await createRecoveryRequest(tx, {
        requester: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          universityId: user.universityId,
        },
        identifier,
        message,
      });
    });

    await sendPasswordResetEmail({
      to: user.email,
      resetUrl,
      expiresMinutes: env.passwordResetTokenTtlMinutes,
      expiresAt,
    });
  }

  return { message: GENERIC_RESET_REQUEST_MESSAGE };
}

export async function validatePasswordResetToken(token: string) {
  const record = await loadTokenOrThrow(token);
  return { valid: true, expiresAt: record.expiresAt };
}

export async function resetPasswordWithToken(
  input: { token: string; newPassword: string } & RequestMeta,
) {
  const record = await loadTokenOrThrow(input.token).catch(async (error) => {
    const stored = await passwordResetRepository.findTokenByHash(
      hashPasswordResetToken(input.token),
    );
    if (stored) {
      await recordAudit(prisma, {
        action: AuditAction.PASSWORD_RESET_FAILED,
        targetUserId: stored.userId,
        entityType: "User",
        entityId: stored.userId,
        description: "Password reset link rejected (invalid, used, or expired)",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      });
    }
    throw error;
  });

  const newPasswordHash = await hashPassword(input.newPassword);

  await prisma.$transaction(async (tx) => {
    // Atomic single-use consumption; a concurrent request loses here.
    const consumed = await passwordResetRepository.consumeToken(tx, record.id);
    if (consumed.count !== 1) {
      throw new ApiError(
        409,
        "RESET_TOKEN_CONFLICT",
        "This password reset link can no longer be used. Request a new one.",
      );
    }

    await tx.user.update({
      where: { id: record.userId },
      data: {
        passwordHash: newPasswordHash,
        passwordChangedAt: new Date(),
        // Revokes every existing session for this account.
        tokenVersion: { increment: 1 },
      },
    });

    await passwordResetRepository.invalidateActiveTokensForUser(tx, record.userId);

    await recordAudit(tx, {
      actorUserId: record.userId,
      targetUserId: record.userId,
      action: AuditAction.PASSWORD_RESET_COMPLETED,
      entityType: "User",
      entityId: record.userId,
      description: "Password reset completed from a reset link",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
  });

  return { message: "Password reset successfully. Sign in with your new password." };
}

/**
 * Administrator-assisted recovery: issues a reset link for a verified,
 * active account. The raw link is returned once and never stored.
 */
export async function issueAdminResetLink(
  adminUserId: string,
  targetUserId: string,
  meta: RequestMeta,
) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  }
  if (target.status !== "ACTIVE") {
    throw new ApiError(
      400,
      "ACCOUNT_NOT_ACTIVE",
      "A reset link can only be issued for an active account",
    );
  }

  const { expiresAt, resetUrl } = await issueToken(
    target.id,
    adminUserId,
    meta.ipAddress ?? null,
  );

  await recordAudit(prisma, {
    actorUserId: adminUserId,
    targetUserId: target.id,
    action: AuditAction.ADMIN_RESET_LINK_ISSUED,
    entityType: "User",
    entityId: target.id,
    description: "Administrator issued a password reset link",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { resetUrl, expiresAt };
}
