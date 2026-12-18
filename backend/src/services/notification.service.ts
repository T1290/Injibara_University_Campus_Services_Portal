import { NotificationType, type Prisma } from "@prisma/client";
import type { RoleCode } from "../constants/roles";
import { notificationRepository } from "../repositories/notification.repository";
import type { DbClient } from "../types/database";
import { ApiError } from "../utils/apiError";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type { NotificationListQuery } from "../validators/notification.validator";

export interface NotificationInput {
  userId: string;
  requestId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  payload?: Prisma.InputJsonValue | null;
}

export const NOTIFICATION_LIMITS = {
  title: 150,
  message: 4000,
} as const;

/** Removes control characters and collapses whitespace in notification text. */
export function sanitizeNotificationText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Validates and bounds notification content before persistence. Callers must
 * never place passwords, tokens, reset codes or internal notes in notifications.
 */
export function normalizeNotificationInput(input: NotificationInput): NotificationInput {
  const title = sanitizeNotificationText(input.title ?? "");
  const message = sanitizeNotificationText(input.message ?? "");

  if (!input.userId?.trim()) throw new Error("Notification recipient is required");
  if (!title) throw new Error("Notification title is required");
  if (!message) throw new Error("Notification message is required");

  return {
    ...input,
    title: title.slice(0, NOTIFICATION_LIMITS.title),
    message: message.slice(0, NOTIFICATION_LIMITS.message),
  };
}

const CATEGORY_BY_TYPE: Partial<
  Record<NotificationType, "assignments" | "announcements">
> = {
  REQUEST_ASSIGNED: "assignments",
  REQUEST_REASSIGNED: "assignments",
  SERVICE_NOTICE_PUBLISHED: "announcements",
};

/**
 * A user's notification preferences are honoured at creation time. Missing
 * preferences (or a client without the model, e.g. in isolated tests) allow the
 * notification. Security-relevant delivery does not go through this table.
 */
async function recipientAllowsNotification(
  db: DbClient,
  userId: string,
  type: NotificationType,
): Promise<boolean> {
  const preferencesModel = (
    db as DbClient & { userPreferences?: DbClient["userPreferences"] }
  ).userPreferences;
  if (!preferencesModel) return true;

  const preferences = await preferencesModel.findUnique({
    where: { userId },
    select: { notificationPreferences: true },
  });
  const stored = preferences?.notificationPreferences;
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return true;

  const category = CATEGORY_BY_TYPE[type] ?? "requestUpdates";
  return (stored as Record<string, unknown>)[category] !== false;
}

export async function createNotification(db: DbClient, input: NotificationInput) {
  const normalized = normalizeNotificationInput(input);
  if (!(await recipientAllowsNotification(db, normalized.userId, normalized.type))) {
    return null;
  }
  return db.notification.create({
    data: {
      userId: normalized.userId,
      requestId: normalized.requestId ?? null,
      type: normalized.type,
      title: normalized.title,
      message: normalized.message,
      payload: normalized.payload ?? undefined,
    },
  });
}

export async function createNotifications(db: DbClient, inputs: NotificationInput[]) {
  const normalized = inputs.map(normalizeNotificationInput);
  const allowed: NotificationInput[] = [];
  for (const input of normalized) {
    if (await recipientAllowsNotification(db, input.userId, input.type)) {
      allowed.push(input);
    }
  }
  if (allowed.length === 0) return { count: 0 };

  return db.notification.createMany({
    data: allowed.map((input) => ({
      userId: input.userId,
      requestId: input.requestId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
      payload: input.payload ?? undefined,
    })),
  });
}

/** Creates one notification per distinct recipient. */
export async function notifyUsers(db: DbClient, inputs: NotificationInput[]): Promise<number> {
  const seen = new Set<string>();
  const unique = inputs.filter((input) => {
    if (seen.has(input.userId)) return false;
    seen.add(input.userId);
    return true;
  });

  if (unique.length === 0) return 0;
  const result = await createNotifications(db, unique);
  return result.count;
}

/**
 * Fans an event out to active holders of the given roles, excluding specified
 * users (normally the acting user). Runs inside the caller's transaction.
 */
export async function notifyRoleHolders(
  db: DbClient,
  roleCodes: readonly RoleCode[],
  build: (userId: string) => NotificationInput,
  options: { excludeUserIds?: readonly string[] } = {},
): Promise<number> {
  const userIds = await notificationRepository.listActiveUserIdsByRoleCodes(roleCodes, db);
  const excluded = new Set(options.excludeUserIds ?? []);
  const recipients = userIds.filter((userId) => !excluded.has(userId));

  return notifyUsers(db, recipients.map(build));
}

// ---------------------------------------------------------------------------
// Read API
// ---------------------------------------------------------------------------

export async function listNotifications(userId: string, query: NotificationListQuery) {
  const filters: { isRead?: boolean; type?: NotificationType } = {};
  if (query.unread !== undefined) filters.isRead = !query.unread;
  else if (query.isRead !== undefined) filters.isRead = query.isRead;
  if (query.type) filters.type = query.type;

  const { page, pageSize, skip, take } = toPagination(query);
  const [items, total, unreadCount] = await Promise.all([
    notificationRepository.listByUser(userId, filters, skip, take),
    notificationRepository.countByUser(userId, filters),
    notificationRepository.countUnread(userId),
  ]);

  return {
    ...buildPaginatedData(items, page, pageSize, total),
    unreadCount,
  };
}

export async function getUnreadCount(userId: string) {
  const unreadCount = await notificationRepository.countUnread(userId);
  return { unreadCount };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const result = await notificationRepository.markRead(notificationId, userId);
  if (result.count !== 1) {
    // Same response for a missing notification and another user's notification.
    throw new ApiError(404, "NOTIFICATION_NOT_FOUND", "Notification was not found");
  }
  return { message: "Notification marked as read" };
}

export async function markAllNotificationsRead(userId: string) {
  const result = await notificationRepository.markAllRead(userId);
  return { message: "All notifications marked as read", updated: result.count };
}

// ---------------------------------------------------------------------------
// Templates (business events)
// ---------------------------------------------------------------------------

export interface RequestNotificationContext {
  recipientUserId: string;
  requestId: string;
  referenceNumber: string;
}

export function buildRequestCreatedNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_SUBMITTED,
    title: "Service request received",
    message: `Your request ${input.referenceNumber} was submitted and is awaiting review.`,
    payload: { referenceNumber: input.referenceNumber },
  };
}

export function buildRequestSubmittedForReviewNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_SUBMITTED,
    title: "New service request",
    message: `Request ${input.referenceNumber} was submitted and needs review.`,
    payload: { referenceNumber: input.referenceNumber },
  };
}

export function buildRequestReviewedNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: "Request reviewed",
    message: `Your request ${input.referenceNumber} is under review.`,
    payload: { referenceNumber: input.referenceNumber, status: "UNDER_REVIEW" },
  };
}

export function buildRequestCancelledNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: "Request cancelled",
    message: `Request ${input.referenceNumber} was cancelled.`,
    payload: { referenceNumber: input.referenceNumber, status: "CANCELLED" },
  };
}

export function buildRequestRejectedNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_REJECTED,
    title: "Request rejected",
    message: `Request ${input.referenceNumber} was rejected. Open the request for the recorded reason.`,
    payload: { referenceNumber: input.referenceNumber, status: "REJECTED" },
  };
}

export function buildRequestAssignedNotification(
  input: RequestNotificationContext & { teamName?: string | null },
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_ASSIGNED,
    title: "New work assigned",
    message: `You have been assigned a new service request (${input.referenceNumber})${input.teamName ? ` for ${input.teamName}` : ""}.`,
    payload: { referenceNumber: input.referenceNumber, teamName: input.teamName ?? null },
  };
}

/**
 * The NotificationType enum currently has no dedicated accepted/declined values.
 * A future migration may add them; until then the event is carried in the payload.
 */
export function buildAssignmentResponseNotification(
  input: RequestNotificationContext & { accepted: boolean },
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: input.accepted ? "Assignment accepted" : "Assignment declined",
    message: input.accepted
      ? `The technician accepted request ${input.referenceNumber}.`
      : `The technician declined request ${input.referenceNumber}; it is ready for reassignment.`,
    payload: {
      referenceNumber: input.referenceNumber,
      event: input.accepted ? "ASSIGNMENT_ACCEPTED" : "ASSIGNMENT_DECLINED",
    },
  };
}

export function buildRequestReassignedNotification(
  input: RequestNotificationContext & { reason?: string | null },
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_REASSIGNED,
    title: "Request reassigned to you",
    message: `Request ${input.referenceNumber} was reassigned to you.${input.reason ? ` Reason: ${input.reason}` : ""}`,
    payload: { referenceNumber: input.referenceNumber },
  };
}

export function buildStatusChangedNotification(
  input: RequestNotificationContext & { status: string },
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: "Request status updated",
    message: `Request ${input.referenceNumber} is now ${input.status.replace(/_/g, " ").toLowerCase()}.`,
    payload: { referenceNumber: input.referenceNumber, status: input.status },
  };
}

export function buildClarificationRequestedNotification(
  input: RequestNotificationContext & { clarificationMessage?: string | null },
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_CLARIFICATION_REQUESTED,
    title: "More information needed",
    message: `Additional information is required for request ${input.referenceNumber}.${input.clarificationMessage ? ` ${input.clarificationMessage}` : ""}`,
    payload: { referenceNumber: input.referenceNumber },
  };
}

export function buildWorkUpdateNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.GENERAL,
    title: "Work progress update",
    message: `New work progress was recorded for request ${input.referenceNumber}.`,
    payload: { referenceNumber: input.referenceNumber, event: "WORK_UPDATE_SUBMITTED" },
  };
}

export function buildRequestResolvedNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_RESOLVED,
    title: "Request resolved",
    message: `Request ${input.referenceNumber} was marked resolved. You may review the outcome and provide feedback.`,
    payload: { referenceNumber: input.referenceNumber },
  };
}

export function buildResolutionAwaitingReviewNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_RESOLVED,
    title: "Resolution awaiting review",
    message: `A resolution was submitted for request ${input.referenceNumber} and needs review.`,
    payload: { referenceNumber: input.referenceNumber, event: "RESOLUTION_SUBMITTED" },
  };
}

export function buildResolutionApprovedNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: "Resolution approved",
    message: `Your resolution for request ${input.referenceNumber} was approved.`,
    payload: { referenceNumber: input.referenceNumber, event: "RESOLUTION_APPROVED" },
  };
}

export function buildRequesterResolutionApprovedNotification(
  input: RequestNotificationContext,
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: "Resolution approved",
    message: `The resolution for your request ${input.referenceNumber} was approved.`,
    payload: { referenceNumber: input.referenceNumber, event: "RESOLUTION_APPROVED" },
  };
}

export function buildResolutionRejectedNotification(
  input: RequestNotificationContext & { reason?: string | null },
): NotificationInput {
  return {
    userId: input.recipientUserId,
    requestId: input.requestId,
    type: NotificationType.REQUEST_STATUS_CHANGED,
    title: "Resolution rejected",
    message: `Your resolution for request ${input.referenceNumber} was rejected and the request returned to active work.${input.reason ? ` Reason: ${input.reason}` : ""}`,
    payload: { referenceNumber: input.referenceNumber, event: "RESOLUTION_REJECTED" },
  };
}
