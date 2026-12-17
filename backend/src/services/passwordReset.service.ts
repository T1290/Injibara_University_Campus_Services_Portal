import { AuditAction } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../config/db";
import { passwordResetRepository } from "../repositories/passwordReset.repository";
import { userRepository } from "../repositories/user.repository";
import { recordAudit } from "./audit.service";
import { sendPasswordResetEmail } from "./email.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { hashPassword, verifyPassword } from "../utils/password";
import {
  buildPasswordResetUrl,
  generatePasswordResetToken,
  hashPasswordResetToken,
  passwordResetTokenExpiry,
} from "../utils/passwordResetToken";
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

export const GENERIC_RESET_REQUEST_MESSAGE =
  "If an account exists for that email address, a password reset link has been sent.";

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
 * Emailed reset link request. The response is identical whether or not the
 * account exists, so the endpoint cannot be used to enumerate accounts.
 */
export async function requestPasswordReset(input: { email: string } & RequestMeta) {
  const user = await userRepository.findByEmailWithRoles(input.email);

  if (user && user.status === "ACTIVE") {
    const token = generatePasswordResetToken();
    const tokenHash = hashPasswordResetToken(token);
    const expiresAt = passwordResetTokenExpiry(env.passwordResetTokenTtlMinutes);

    await prisma.$transaction(async (tx) => {
      // A new request supersedes older links for the same account.
      await passwordResetRepository.invalidateActiveTokensForUser(tx, user.id);
      await passwordResetRepository.createToken(tx, {
        userId: user.id,
        tokenHash,
        expiresAt,
        requestedIp: input.ipAddress ?? null,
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
    });

    // Delivery problems are logged inside the email service; the API response
    // stays generic either way.
    await sendPasswordResetEmail({
      to: user.email,
      resetUrl: buildPasswordResetUrl(env.frontendUrl, token),
      expiresMinutes: env.passwordResetTokenTtlMinutes,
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
      description: "Password reset completed from an emailed link",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
  });

  return { message: "Password reset successfully. Sign in with your new password." };
}

export async function invalidateResetCode(
  adminUserId: string,
  resetCodeId: string,
  reason: string | undefined,
  meta: RequestMeta,
) {  const record = await passwordResetRepository.findById(resetCodeId);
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
