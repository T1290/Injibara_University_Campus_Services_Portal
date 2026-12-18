import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

export const userPreferencesRepository = {
  findByUserId(userId: string) {
    return prisma.userPreferences.findUnique({ where: { userId } });
  },

  upsert(tx: DbClient, userId: string, data: Prisma.UserPreferencesUpdateInput) {
    return tx.userPreferences.upsert({
      where: { userId },
      update: data,
      create: {
        userId,
        ...(data.language ? { language: data.language as string } : {}),
        ...(data.notificationPreferences !== undefined
          ? { notificationPreferences: data.notificationPreferences }
          : {}),
      },
    });
  },
};
