import { AuditAction } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../config/db";
import { passwordResetRepository } from "../repositories/passwordReset.repository";
import { userRepository } from "../repositories/user.repository";
import { recordAudit } from "./audit.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { hashPassword, verifyPassword } from "../utils/password";
import { generateResetCode, resetCodeExpiry } from "../utils/resetCode";

const INVALID_RESET = () =>
  new ApiError(400, "INVALID_RESET_CODE", "Invalid or expired password reset code");

/**
 * Admin-assisted reset: the issuing administrator receives the plain code once
 * so it can be conveyed to the verified user. Only the bcrypt hash is stored.
 * The code is never written to audit logs and never included in list responses.
 */
export async function issueResetCode(
  adminUserId: string,
  targetUserId: string,
  meta: RequestMeta,
) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  }

  const code = generateResetCode(env.passwordResetCodeLength);
  const codeHash = await hashPassword(code);
  const expiresAt = resetCodeExpiry(env.passwordResetCodeTtlMinutes);

  const record = await prisma.$transaction(async (tx) => {
    const superseded = await passwordResetRepository.invalidateActiveCodesForUser(
      tx,
      targetUserId,
      "Superseded by a newly issued reset code",
    );

    if (superseded.count > 0) {
      await recordAudit(tx, {
        actorUserId: adminUserId,
        targetUserId,
        action: AuditAction.PASSWORD_RESET_INVALIDATED,
        entityType: "User",
        entityId: targetUserId,
        description: `${superseded.count} previous password reset code(s) invalidated by a new issue`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    const created = await passwordResetRepository.create(tx, {
      userId: targetUserId,
      issuedByAdminId: adminUserId,
      codeHash,
      expiresAt,
    });

    await recordAudit(tx, {
      actorUserId: adminUserId,
      targetUserId,
      action: AuditAction.PASSWORD_RESET_REQUESTED,
      entityType: "User",
      entityId: targetUserId,
      description: "Administrator initiated an assisted password reset",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await recordAudit(tx, {
      actorUserId: adminUserId,
      targetUserId,
      action: AuditAction.PASSWORD_RESET_CODE_ISSUED,
      entityType: "PasswordResetCode",
      entityId: created.id,
      description: "Single-use password reset code issued",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  });

  // Development convenience only. The code is also returned once to the issuing admin.
  if (env.nodeEnv !== "production") {
    console.log(
      `[password-reset][dev] reset code for ${target.email}: ${code} (expires ${expiresAt.toISOString()})`,
    );
  }

  return {
    id: record.id,
    userId: targetUserId,
    expiresAt: record.expiresAt,
    resetCode: code,
  };
}

export async function completePasswordReset(
  input: {
    email: string;
    code: string;
    newPassword: string;
  } & RequestMeta,
) {
  const user = await userRepository.findByEmailWithRoles(input.email);
  if (!user) {
    throw INVALID_RESET();
  }

  const candidates = await passwordResetRepository.findUsableCandidates(user.id);
  let matchedCodeId: string | null = null;

  for (const candidate of candidates) {
    const matches = await verifyPassword(input.code, candidate.codeHash);
    if (matches) {
      matchedCodeId = candidate.id;
      break;
    }
  }

  if (!matchedCodeId) {
    await recordAudit(prisma, {
      action: AuditAction.PASSWORD_RESET_FAILED,
      targetUserId: user.id,
      entityType: "User",
      entityId: user.id,
      description: "Invalid or expired password reset code",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    throw INVALID_RESET();
  }

  const newPasswordHash = await hashPassword(input.newPassword);

  await prisma.$transaction(async (tx) => {
    const consumed = await passwordResetRepository.consume(tx, matchedCodeId as string, user.id);
    if (consumed.count !== 1) {
      throw INVALID_RESET();
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        passwordChangedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    });

    await passwordResetRepository.invalidateActiveCodesForUser(
      tx,
      user.id,
      "Password reset completed",
    );

    await recordAudit(tx, {
      actorUserId: user.id,
      targetUserId: user.id,
      action: AuditAction.PASSWORD_RESET_COMPLETED,
      entityType: "User",
      entityId: user.id,
      description: "Password reset completed with a single-use code",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
  });

  return { message: "Password reset completed successfully. Sign in with the new password." };
}

export async function invalidateResetCode(
  adminUserId: string,
  resetCodeId: string,
  reason: string | undefined,
  meta: RequestMeta,
) {
  const record = await passwordResetRepository.findById(resetCodeId);
  if (!record) {
    throw new ApiError(404, "RESET_CODE_NOT_FOUND", "Password reset code was not found");
  }
  if (record.usedAt) {
    throw new ApiError(409, "RESET_CODE_ALREADY_USED", "Password reset code has already been used");
  }
  if (record.invalidatedAt) {
    throw new ApiError(409, "RESET_CODE_ALREADY_INVALIDATED", "Password reset code is already invalid");
  }

  const invalidationReason = reason?.trim() || "Invalidated by administrator";

  await prisma.$transaction(async (tx) => {
    await passwordResetRepository.invalidate(tx, resetCodeId, invalidationReason);
    await recordAudit(tx, {
      actorUserId: adminUserId,
      targetUserId: record.userId,
      action: AuditAction.PASSWORD_RESET_INVALIDATED,
      entityType: "PasswordResetCode",
      entityId: record.id,
      description: `Password reset code invalidated: ${invalidationReason}`,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return { message: "Password reset code invalidated" };
}
