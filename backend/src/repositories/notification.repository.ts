import { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

const notificationSelect = {
  id: true,
  requestId: true,
  type: true,
  title: true,
  message: true,
  payload: true,
  isRead: true,
  readAt: true,
  createdAt: true,
  request: { select: { id: true, referenceNumber: true } },
} satisfies Prisma.NotificationSelect;

export type NotificationRecord = Prisma.NotificationGetPayload<{
  select: typeof notificationSelect;
}>;

export interface NotificationFilters {
  isRead?: boolean;
  type?: NotificationType;
}

export const notificationRepository = {
  listByUser(
    userId: string,
    filters: NotificationFilters,
    skip: number,
    take: number,
  ): Promise<NotificationRecord[]> {
    return prisma.notification.findMany({
      where: { userId, ...filters },
      select: notificationSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
    });
  },

  countByUser(userId: string, filters: NotificationFilters): Promise<number> {
    return prisma.notification.count({ where: { userId, ...filters } });
  },

  countUnread(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, isRead: false } });
  },

  markRead(notificationId: string, userId: string) {
    return prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    });
  },

  markAllRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  },

  /** Active account IDs holding any of the given roles, used for event fan-out. */
  async listActiveUserIdsByRoleCodes(
    roleCodes: readonly string[],
    db: DbClient = prisma,
  ): Promise<string[]> {
    const users = await db.user.findMany({
      where: {
        status: "ACTIVE",
        roles: {
          some: {
            isActive: true,
            role: { code: { in: [...roleCodes] } },
          },
        },
      },
      select: { id: true },
    });
    return users.map((user) => user.id);
  },
};
