import { AuditAction } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../config/db";
import { userRepository, userWithRolesInclude, type UserWithRoles } from "../repositories/user.repository";
import { recordAudit } from "./audit.service";
import { ApiError } from "../utils/apiError";
import { signAccessToken } from "../utils/jwt";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "../utils/password";

export interface RequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface SafeUser {
  id: string;
  universityId: string | null;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  department: string | null;
  status: string;
  mustChangePassword: boolean;
  hasAvatar: boolean;
  avatarUpdatedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  roles: Array<{ code: string; name: string }>;
}

export function toSafeUser(user: UserWithRoles): SafeUser {
  return {
    id: user.id,
    universityId: user.universityId,
    email: user.email,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    department: user.department,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    hasAvatar: Boolean(user.avatarStoredName),
    avatarUpdatedAt: user.avatarUpdatedAt,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    roles: user.roles.map((entry) => ({ code: entry.role.code, name: entry.role.name })),
  };
}

const INVALID_CREDENTIALS = () =>
  new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password");

export async function login(
  input: { identifier: string; password: string } & RequestMeta,
) {
  const identifier = input.identifier.trim();
  // Accounts authenticate with their explicitly assigned university email.
  const user = await userRepository.findByEmailWithRoles(identifier);

  if (!user) {
    // Keep the timing similar to a real hash comparison to reduce account enumeration.
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    throw INVALID_CREDENTIALS();
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);
  if (!passwordValid) {
    await recordAudit(prisma, {
      action: AuditAction.LOGIN_FAILED,
      targetUserId: user.id,
      entityType: "User",
      entityId: user.id,
      description: "Failed login attempt",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    throw INVALID_CREDENTIALS();
  }

  if (user.status !== "ACTIVE") {
    await recordAudit(prisma, {
      action: AuditAction.LOGIN_FAILED,
      targetUserId: user.id,
      entityType: "User",
      entityId: user.id,
      description: "Login attempt on inactive account",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    throw new ApiError(403, "ACCOUNT_INACTIVE", "This account is not active");
  }

  if (
    user.mustChangePassword &&
    user.temporaryPasswordExpiresAt &&
    user.temporaryPasswordExpiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError(
      403,
      "TEMPORARY_PASSWORD_EXPIRED",
      "Your temporary password has expired. Contact your system administrator to request a new one.",
    );
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: userWithRolesInclude,
    });

    await recordAudit(tx, {
      actorUserId: user.id,
      targetUserId: user.id,
      action: AuditAction.LOGIN_SUCCESS,
      entityType: "User",
      entityId: user.id,
      description: "Login successful",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    if (user.mustChangePassword) {
      await recordAudit(tx, {
        actorUserId: user.id,
        targetUserId: user.id,
        action: AuditAction.FIRST_LOGIN_SUCCESS,
        entityType: "User",
        entityId: user.id,
        description: "First login with a temporary credential; password change required",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      });
    }

    return updated;
  });

  return {
    token: signAccessToken(updatedUser.id, updatedUser.tokenVersion),
    tokenType: "Bearer" as const,
    expiresIn: env.jwtAccessExpiresIn,
    user: toSafeUser(updatedUser),
  };
}

/**
 * Mandatory first-login password replacement. Requires a valid session whose
 * account still has `mustChangePassword` set and an unexpired credential.
 */
export async function changeFirstLoginPassword(
  userId: string,
  input: { newPassword: string } & RequestMeta,
) {
  const user = await userRepository.findByIdWithRoles(userId);
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  }

  if (!user.mustChangePassword) {
    throw new ApiError(
      409,
      "PASSWORD_CHANGE_NOT_REQUIRED",
      "Your account already has a personal password.",
    );
  }

  if (user.temporaryPasswordExpiresAt && user.temporaryPasswordExpiresAt.getTime() <= Date.now()) {
    throw new ApiError(
      403,
      "TEMPORARY_PASSWORD_EXPIRED",
      "Your temporary password has expired. Contact your system administrator to request a new one.",
    );
  }

  const newPasswordHash = await hashPassword(input.newPassword);

  const updatedUser = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
        temporaryPasswordExpiresAt: null,
        passwordChangedAt: new Date(),
        // Revokes the temporary-credential session.
        tokenVersion: { increment: 1 },
      },
      include: userWithRolesInclude,
    });

    await recordAudit(tx, {
      actorUserId: userId,
      targetUserId: userId,
      action: AuditAction.FIRST_LOGIN_PASSWORD_CHANGED,
      entityType: "User",
      entityId: userId,
      description: "First-login password established",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return updated;
  });

  return {
    message: "Your password has been set. Welcome to INU CampServe.",
    token: signAccessToken(updatedUser.id, updatedUser.tokenVersion),
    tokenType: "Bearer" as const,
    expiresIn: env.jwtAccessExpiresIn,
    user: toSafeUser(updatedUser),
  };
}

export async function logout(userId: string, meta: RequestMeta) {
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });

    await recordAudit(tx, {
      actorUserId: userId,
      targetUserId: userId,
      action: AuditAction.LOGOUT,
      entityType: "User",
      entityId: userId,
      description: "Logout completed and tokens revoked",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return { message: "Signed out successfully" };
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const user = await userRepository.findByIdWithRoles(userId);
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  }
  if (user.status !== "ACTIVE") {
    throw new ApiError(403, "ACCOUNT_INACTIVE", "This account is not active");
  }
  return toSafeUser(user);
}

export async function changePassword(
  userId: string,
  input: { currentPassword: string; newPassword: string } & RequestMeta,
) {
  const user = await userRepository.findByIdWithRoles(userId);
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  }

  const currentValid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!currentValid) {
    throw new ApiError(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect");
  }

  if (input.currentPassword === input.newPassword) {
    throw new ApiError(400, "PASSWORD_UNCHANGED", "The new password must be different from the current password");
  }

  const newPasswordHash = await hashPassword(input.newPassword);

  const updatedUser = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        passwordChangedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
      include: userWithRolesInclude,
    });

    await recordAudit(tx, {
      actorUserId: userId,
      targetUserId: userId,
      action: AuditAction.PASSWORD_CHANGED,
      entityType: "User",
      entityId: userId,
      description: "User changed their own password",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return updated;
  });

  return {
    message: "Password changed successfully",
    token: signAccessToken(updatedUser.id, updatedUser.tokenVersion),
    tokenType: "Bearer" as const,
    expiresIn: env.jwtAccessExpiresIn,
    user: toSafeUser(updatedUser),
  };
}
