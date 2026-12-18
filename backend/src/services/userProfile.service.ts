import fs from "node:fs";
import { AuditAction, type Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { resolveStoredPath } from "../middleware/upload";
import { userPreferencesRepository } from "../repositories/userPreferences.repository";
import { userRepository, userWithRolesInclude, type UserWithRoles } from "../repositories/user.repository";
import { recordAudit } from "./audit.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import type {
  NotificationPreferencesInput,
  UpdateProfileInput,
  UpdateSettingsInput,
} from "../validators/user.validator";

export interface NotificationPreferences {
  requestUpdates: boolean;
  assignments: boolean;
  announcements: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  requestUpdates: true,
  assignments: true,
  announcements: true,
};

export function toNotificationPreferences(
  value: Prisma.JsonValue | null | undefined,
): NotificationPreferences {
  const stored =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  return {
    requestUpdates: stored.requestUpdates !== false,
    assignments: stored.assignments !== false,
    announcements: stored.announcements !== false,
  };
}

export function toProfile(user: UserWithRoles) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    department: user.department,
    universityId: user.universityId,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    mustChangePassword: user.mustChangePassword,
    roles: user.roles.map((entry) => ({ code: entry.role.code, name: entry.role.name })),
    lastLoginAt: user.lastLoginAt,
    passwordChangedAt: user.passwordChangedAt,
    createdAt: user.createdAt,
    hasAvatar: Boolean(user.avatarStoredName),
    avatarUpdatedAt: user.avatarUpdatedAt,
  };
}

export async function getMyProfile(userId: string) {
  const user = await userRepository.findByIdWithRoles(userId);
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  return { profile: toProfile(user) };
}

/**
 * Self-service update limited to fields the user may change. CampServe ID,
 * university ID, role, account status and email are intentionally not
 * accepted here; email changes require administrator action.
 */
export async function updateMyProfile(
  userId: string,
  input: UpdateProfileInput,
  meta: RequestMeta,
) {
  const existing = await userRepository.findByIdWithRoles(userId);
  if (!existing) throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");

  const data: Prisma.UserUncheckedUpdateInput = {};
  if (input.fullName !== undefined && input.fullName !== existing.fullName) {
    data.fullName = input.fullName;
  }
  if (input.phoneNumber !== undefined && (input.phoneNumber || null) !== existing.phoneNumber) {
    data.phoneNumber = input.phoneNumber || null;
  }
  if (input.email !== undefined) {
    // Only the SYSTEM_ADMIN may change their own address, and only for the
    // account derived from the authenticated session.
    const isSystemAdmin = existing.roles.some((entry) => entry.role.code === "SYSTEM_ADMIN");
    if (!isSystemAdmin) {
      throw new ApiError(
        403,
        "EMAIL_EDIT_FORBIDDEN",
        "Only a system administrator can change their own email address",
      );
    }

    const normalized = input.email.trim().toLowerCase();
    if (normalized !== existing.email) {
      const duplicate = await prisma.user.findFirst({
        where: { email: { equals: normalized, mode: "insensitive" }, id: { not: userId } },
        select: { id: true },
      });
      if (duplicate) {
        throw new ApiError(409, "EMAIL_IN_USE", "That email address is already registered");
      }
      data.email = normalized;
      // No verification workflow exists yet, so a changed address is unverified.
      data.isEmailVerified = false;
    }
  }

  if (Object.keys(data).length === 0) {
    throw new ApiError(400, "NOTHING_TO_UPDATE", "Provide at least one changed field");
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data,
    include: userWithRolesInclude,
  });

  await recordAudit(prisma, {
    actorUserId: userId,
    targetUserId: userId,
    action: AuditAction.USER_UPDATED,
    entityType: "User",
    entityId: userId,
    description: "User updated their own profile",
    oldValues: {
      fullName: existing.fullName,
      phoneNumber: existing.phoneNumber,
      email: existing.email,
    },
    newValues: {
      fullName: updated.fullName,
      phoneNumber: updated.phoneNumber,
      email: updated.email,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { profile: toProfile(updated) };
}

export async function setMyAvatar(
  userId: string,
  file: Express.Multer.File | undefined,
  meta: RequestMeta,
) {
  if (!file) throw new ApiError(400, "FILE_REQUIRED", "Select an image to upload");

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatarStoredName: true },
  });
  if (!existing) throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      avatarStoredName: file.filename,
      avatarMimeType: file.mimetype,
      avatarUpdatedAt: new Date(),
    },
    include: userWithRolesInclude,
  });

  // Replace: remove the previous image only after the new one is stored.
  if (existing.avatarStoredName) {
    const previous = resolveStoredPath(existing.avatarStoredName);
    if (previous) fs.rmSync(previous, { force: true });
  }

  await recordAudit(prisma, {
    actorUserId: userId,
    targetUserId: userId,
    action: AuditAction.PROFILE_PHOTO_UPDATED,
    entityType: "User",
    entityId: userId,
    description: "User updated their profile photo",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { profile: toProfile(updated) };
}

export async function removeMyAvatar(userId: string, meta: RequestMeta) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatarStoredName: true },
  });
  if (!existing) throw new ApiError(404, "USER_NOT_FOUND", "User account was not found");
  if (!existing.avatarStoredName) {
    throw new ApiError(404, "NO_AVATAR", "There is no profile photo to remove");
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { avatarStoredName: null, avatarMimeType: null, avatarUpdatedAt: null },
    include: userWithRolesInclude,
  });

  const stored = resolveStoredPath(existing.avatarStoredName);
  if (stored) fs.rmSync(stored, { force: true });

  await recordAudit(prisma, {
    actorUserId: userId,
    targetUserId: userId,
    action: AuditAction.PROFILE_PHOTO_UPDATED,
    entityType: "User",
    entityId: userId,
    description: "User removed their profile photo",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { profile: toProfile(updated) };
}

export async function getMyAvatarFile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatarStoredName: true, avatarMimeType: true },
  });
  if (!user?.avatarStoredName) {
    throw new ApiError(404, "NO_AVATAR", "There is no profile photo");
  }
  const absolutePath = resolveStoredPath(user.avatarStoredName);
  if (!absolutePath || !fs.existsSync(absolutePath)) {
    throw new ApiError(404, "AVATAR_FILE_MISSING", "The stored profile photo is no longer available");
  }
  return { absolutePath, mimeType: user.avatarMimeType ?? "application/octet-stream" };
}

export async function getMySettings(userId: string) {
  const preferences = await userPreferencesRepository.findByUserId(userId);
  return {
    settings: {
      language: preferences?.language ?? "en",
      availableLanguages: [{ code: "en", label: "English" }],
      notificationPreferences: toNotificationPreferences(
        preferences?.notificationPreferences,
      ),
      updatedAt: preferences?.updatedAt ?? null,
    },
  };
}

export async function updateMySettings(
  userId: string,
  input: UpdateSettingsInput,
  meta: RequestMeta,
) {
  const data: Prisma.UserPreferencesUpdateInput = {};

  if (input.language !== undefined) {
    data.language = input.language;
  }

  if (input.notificationPreferences !== undefined) {
    const current = await getMySettings(userId);
    data.notificationPreferences = {
      ...current.settings.notificationPreferences,
      ...(input.notificationPreferences as NotificationPreferencesInput),
    };
  }

  await prisma.$transaction(async (tx) => {
    await userPreferencesRepository.upsert(tx, userId, data);
    await recordAudit(tx, {
      actorUserId: userId,
      targetUserId: userId,
      action:
        input.notificationPreferences !== undefined
          ? AuditAction.NOTIFICATION_PREFERENCES_UPDATED
          : AuditAction.SETTINGS_UPDATED,
      entityType: "UserPreferences",
      entityId: userId,
      description: "User updated their application settings",
      newValues: {
        ...(input.language !== undefined ? { language: input.language } : {}),
        ...(input.notificationPreferences !== undefined
          ? { notificationPreferences: input.notificationPreferences }
          : {}),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return getMySettings(userId);
}
