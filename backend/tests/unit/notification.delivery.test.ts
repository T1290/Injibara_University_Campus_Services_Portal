import { beforeEach, describe, expect, it, vi } from "vitest";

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

import { NotificationType } from "@prisma/client";
import { notificationRepository } from "../../src/repositories/notification.repository";
import {
  buildAssignmentResponseNotification,
  buildRequestAssignedNotification,
  buildRequestSubmittedForReviewNotification,
  buildResolutionRejectedNotification,
  createNotification,
  normalizeNotificationInput,
  notifyRoleHolders,
  notifyUsers,
  sanitizeNotificationText,
} from "../../src/services/notification.service";

function fakeDb() {
  return {
    notification: {
      create: vi.fn().mockResolvedValue({ id: "notification-1" }),
      createMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
  };
}

const context = {
  requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  referenceNumber: "INU-2026-000001",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(notificationRepository.listActiveUserIdsByRoleCodes).mockResolvedValue([
    "user-1",
    "user-2",
  ]);
});

describe("notification content", () => {
  it("sanitises control characters and collapses whitespace", () => {
    expect(sanitizeNotificationText("  Hello\u0000  world \n\t again  ")).toBe("Hello world again");
  });

  it("requires a recipient, title and message", () => {
    const base = { userId: "u1", type: NotificationType.GENERAL, title: "T", message: "M" };
    expect(() => normalizeNotificationInput({ ...base, userId: "" })).toThrow(/recipient/i);
    expect(() => normalizeNotificationInput({ ...base, title: " " })).toThrow(/title/i);
    expect(() => normalizeNotificationInput({ ...base, message: "" })).toThrow(/message/i);
  });

  it("bounds title and message lengths", () => {
    const normalized = normalizeNotificationInput({
      userId: "u1",
      type: NotificationType.GENERAL,
      title: "t".repeat(400),
      message: "m".repeat(5000),
    });
    expect(normalized.title).toHaveLength(150);
    expect(normalized.message).toHaveLength(4000);
  });

  it("never includes secrets in the supported templates", () => {
    const templates = [
      buildRequestSubmittedForReviewNotification({ recipientUserId: "u1", ...context }),
      buildRequestAssignedNotification({ recipientUserId: "u1", ...context }),
      buildAssignmentResponseNotification({ recipientUserId: "u1", ...context, accepted: true }),
      buildResolutionRejectedNotification({ recipientUserId: "u1", ...context, reason: "Insufficient evidence" }),
    ];

    for (const template of templates) {
      const serialized = JSON.stringify(template).toLowerCase();
      expect(serialized).not.toContain("password");
      expect(serialized).not.toContain("token");
      expect(serialized).not.toContain("codehash");
    }
  });
});

describe("notification delivery", () => {
  it("creates a single normalised notification", async () => {
    const db = fakeDb();
    await createNotification(db as never, {
      userId: "u1",
      type: NotificationType.GENERAL,
      title: "  Title  ",
      message: "  Message  ",
    });

    expect(db.notification.create).toHaveBeenCalledWith({
      data: {
        userId: "u1",
        requestId: null,
        type: NotificationType.GENERAL,
        title: "Title",
        message: "Message",
        payload: undefined,
      },
    });
  });

  it("deduplicates recipients in batch delivery", async () => {
    const db = fakeDb();
    const count = await notifyUsers(db as never, [
      { userId: "u1", type: NotificationType.GENERAL, title: "A", message: "M" },
      { userId: "u1", type: NotificationType.GENERAL, title: "A", message: "M" },
      { userId: "u2", type: NotificationType.GENERAL, title: "A", message: "M" },
    ]);

    expect(count).toBe(2);
    const data = db.notification.createMany.mock.calls[0][0].data;
    expect(data.map((entry: { userId: string }) => entry.userId)).toEqual(["u1", "u2"]);
  });

  it("fans out to role holders while excluding the actor", async () => {
    const db = fakeDb();
    vi.mocked(notificationRepository.listActiveUserIdsByRoleCodes).mockResolvedValue([
      "coordinator-1",
      "coordinator-2",
      "actor-1",
    ]);

    const count = await notifyRoleHolders(
      db as never,
      ["COORDINATOR"],
      (userId) => ({
        userId,
        type: NotificationType.REQUEST_SUBMITTED,
        title: "New service request",
        message: `Request ${context.referenceNumber} needs review.`,
      }),
      { excludeUserIds: ["actor-1"] },
    );

    expect(count).toBe(2);
    const data = db.notification.createMany.mock.calls[0][0].data;
    expect(data.map((entry: { userId: string }) => entry.userId)).toEqual([
      "coordinator-1",
      "coordinator-2",
    ]);
    expect(data.some((entry: { userId: string }) => entry.userId === "actor-1")).toBe(false);
  });

  it("returns zero when there are no recipients", async () => {
    const db = fakeDb();
    vi.mocked(notificationRepository.listActiveUserIdsByRoleCodes).mockResolvedValue([]);
    const count = await notifyRoleHolders(db as never, ["SUPERVISOR"], (userId) => ({
      userId,
      type: NotificationType.GENERAL,
      title: "T",
      message: "M",
    }));
    expect(count).toBe(0);
    expect(db.notification.createMany).not.toHaveBeenCalled();
  });

  it("propagates persistence failures so the business transaction can roll back", async () => {
    const db = fakeDb();
    db.notification.createMany.mockRejectedValue(new Error("insert failed"));

    await expect(
      notifyUsers(db as never, [
        { userId: "u1", type: NotificationType.GENERAL, title: "T", message: "M" },
      ]),
    ).rejects.toThrow("insert failed");
  });
});
