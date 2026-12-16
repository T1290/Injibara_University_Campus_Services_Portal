import { describe, expect, it } from "vitest";
import { NotificationType } from "@prisma/client";
import {
  NOTIFICATION_LIMITS,
  buildAssignmentResponseNotification,
  buildClarificationRequestedNotification,
  buildRequestAssignedNotification,
  buildRequestCreatedNotification,
  buildRequestReassignedNotification,
  buildRequestResolvedNotification,
  buildStatusChangedNotification,
  normalizeNotificationInput,
} from "../../../src/services/notification.service";

const context = {
  recipientUserId: "user-1",
  requestId: "request-1",
  referenceNumber: "INU-2026-000001",
};

describe("notification validation", () => {
  it("requires a recipient, title and message", () => {
    expect(() =>
      normalizeNotificationInput({
        userId: "",
        type: NotificationType.GENERAL,
        title: "Title",
        message: "Message",
      }),
    ).toThrow(/recipient/i);

    expect(() =>
      normalizeNotificationInput({
        userId: "user-1",
        type: NotificationType.GENERAL,
        title: " ",
        message: "Message",
      }),
    ).toThrow(/title/i);

    expect(() =>
      normalizeNotificationInput({
        userId: "user-1",
        type: NotificationType.GENERAL,
        title: "Title",
        message: "",
      }),
    ).toThrow(/message/i);
  });

  it("trims and bounds long content", () => {
    const normalized = normalizeNotificationInput({
      userId: "user-1",
      type: NotificationType.GENERAL,
      title: `  ${"t".repeat(400)}  `,
      message: `  ${"m".repeat(5000)}  `,
    });

    expect(normalized.title).toHaveLength(NOTIFICATION_LIMITS.title);
    expect(normalized.message).toHaveLength(NOTIFICATION_LIMITS.message);
    expect(normalized.title.startsWith("t")).toBe(true);
  });
});

describe("notification templates", () => {
  it("builds a request-created notification for the requester", () => {
    const notification = buildRequestCreatedNotification(context);
    expect(notification).toMatchObject({
      userId: "user-1",
      requestId: "request-1",
      type: NotificationType.REQUEST_SUBMITTED,
    });
    expect(notification.payload).toEqual({ referenceNumber: context.referenceNumber });
  });

  it("builds assignment, reassignment and resolution notifications", () => {
    expect(buildRequestAssignedNotification({ ...context, teamName: "Water Services" }).type).toBe(NotificationType.REQUEST_ASSIGNED);
    expect(buildRequestReassignedNotification({ ...context, reason: "Technician declined" }).type).toBe(NotificationType.REQUEST_REASSIGNED);
    expect(buildRequestResolvedNotification(context).type).toBe(NotificationType.REQUEST_RESOLVED);
    expect(buildClarificationRequestedNotification({ ...context, clarificationMessage: "Which room?" }).type).toBe(
      NotificationType.REQUEST_CLARIFICATION_REQUESTED,
    );
  });

  it("records assignment responses in the payload until dedicated enum values exist", () => {
    const accepted = buildAssignmentResponseNotification({ ...context, accepted: true });
    const declined = buildAssignmentResponseNotification({ ...context, accepted: false });

    expect(accepted.type).toBe(NotificationType.REQUEST_STATUS_CHANGED);
    expect(accepted.payload).toMatchObject({ event: "ASSIGNMENT_ACCEPTED" });
    expect(declined.payload).toMatchObject({ event: "ASSIGNMENT_DECLINED" });
  });

  it("includes the new status for status-change notifications", () => {
    const notification = buildStatusChangedNotification({ ...context, status: "IN_PROGRESS" });
    expect(notification.type).toBe(NotificationType.REQUEST_STATUS_CHANGED);
    expect(notification.payload).toMatchObject({ status: "IN_PROGRESS" });
  });

  it("never embeds secrets in notification content", () => {
    const templates = [
      buildRequestCreatedNotification(context),
      buildRequestAssignedNotification(context),
      buildAssignmentResponseNotification({ ...context, accepted: true }),
      buildAssignmentResponseNotification({ ...context, accepted: false }),
      buildRequestReassignedNotification(context),
      buildStatusChangedNotification({ ...context, status: "RESOLVED" }),
      buildClarificationRequestedNotification(context),
      buildRequestResolvedNotification(context),
    ];

    for (const template of templates) {
      const serialized = JSON.stringify(template).toLowerCase();
      expect(serialized).not.toContain("password");
      expect(serialized).not.toContain("token");
      expect(serialized).not.toContain("codehash");
    }
  });
});
