import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../src/repositories/notification.repository", () => ({
  notificationRepository: {
    listByUser: vi.fn(),
    countByUser: vi.fn(),
    countUnread: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    listActiveUserIdsByRoleCodes: vi.fn(),
  },
}));

import { createApp } from "../../src/app";
import { notificationRepository } from "../../src/repositories/notification.repository";
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../src/services/notification.service";
import { notificationListQuerySchema } from "../../src/validators/notification.validator";

const notificationId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(notificationRepository.listByUser).mockResolvedValue([] as never);
  vi.mocked(notificationRepository.countByUser).mockResolvedValue(0);
  vi.mocked(notificationRepository.countUnread).mockResolvedValue(3);
});

describe("notification read API", () => {
  it("lists only the requesting user's notifications with pagination and unread count", async () => {
    const result = await listNotifications("user-1", notificationListQuerySchema.parse({}));

    expect(notificationRepository.listByUser).toHaveBeenCalledWith("user-1", {}, 0, 20);
    expect(notificationRepository.countByUser).toHaveBeenCalledWith("user-1", {});
    expect(result).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
      unreadCount: 3,
    });
  });

  it("supports unread-only and type filters", async () => {
    await listNotifications(
      "user-1",
      notificationListQuerySchema.parse({ unread: "true", type: "REQUEST_ASSIGNED" }),
    );
    expect(notificationRepository.listByUser).toHaveBeenCalledWith(
      "user-1",
      { isRead: false, type: "REQUEST_ASSIGNED" },
      0,
      20,
    );

    await listNotifications("user-1", notificationListQuerySchema.parse({ isRead: "true" }));
    expect(notificationRepository.listByUser).toHaveBeenLastCalledWith(
      "user-1",
      { isRead: true },
      0,
      20,
    );
  });

  it("applies pagination", async () => {
    await listNotifications("user-1", notificationListQuerySchema.parse({ page: "3", pageSize: "10" }));
    expect(notificationRepository.listByUser).toHaveBeenCalledWith("user-1", {}, 20, 10);
  });

  it("returns the unread count", async () => {
    await expect(getUnreadCount("user-1")).resolves.toEqual({ unreadCount: 3 });
  });

  it("marks an owned notification as read", async () => {
    vi.mocked(notificationRepository.markRead).mockResolvedValue({ count: 1 } as never);

    await expect(markNotificationRead("user-1", notificationId)).resolves.toEqual({
      message: "Notification marked as read",
    });
    expect(notificationRepository.markRead).toHaveBeenCalledWith(notificationId, "user-1");
  });

  it("fails identically for another user's or a missing notification", async () => {
    vi.mocked(notificationRepository.markRead).mockResolvedValue({ count: 0 } as never);

    await expect(markNotificationRead("user-2", notificationId)).rejects.toMatchObject({
      statusCode: 404,
      code: "NOTIFICATION_NOT_FOUND",
      message: "Notification was not found",
    });
  });

  it("marks all of the user's notifications as read", async () => {
    vi.mocked(notificationRepository.markAllRead).mockResolvedValue({ count: 3 } as never);

    await expect(markAllNotificationsRead("user-1")).resolves.toEqual({
      message: "All notifications marked as read",
      updated: 3,
    });
    expect(notificationRepository.markAllRead).toHaveBeenCalledWith("user-1");
  });

  it.each([
    "STUDENT",
    "INSTRUCTOR",
    "ADMIN_STAFF",
    "COORDINATOR",
    "TECHNICIAN",
    "SUPERVISOR",
    "MANAGEMENT",
    "SYSTEM_ADMIN",
  ])("keeps %s notifications scoped to that account", async (role) => {
    const userId = `${role.toLowerCase()}-user`;
    await listNotifications(userId, notificationListQuerySchema.parse({}));
    expect(notificationRepository.listByUser).toHaveBeenCalledWith(userId, {}, 0, 20);
  });
});

describe("notification route protection", () => {
  const app = createApp();

  it.each([
    ["get", "/api/v1/notifications"],
    ["get", "/api/v1/notifications/unread-count"],
    ["patch", `/api/v1/notifications/${notificationId}/read`],
    ["patch", "/api/v1/notifications/read-all"],
    ["post", "/api/v1/notifications/read-all"],
  ] as const)("rejects an unauthenticated %s %s", async (method, path) => {
    const response =
      method === "get"
        ? await request(app).get(path)
        : method === "post"
          ? await request(app).post(path)
          : await request(app).patch(path);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      error: { code: "UNAUTHENTICATED", message: "Authentication is required" },
    });
  });
});
