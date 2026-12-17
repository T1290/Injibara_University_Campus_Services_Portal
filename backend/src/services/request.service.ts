import { AuditAction, AssignmentStatus, RequestStatus, type Prisma } from "@prisma/client";
import { hasPermission, PERMISSIONS } from "../constants/permissions";
import { ROLE_CODES, type RoleCode } from "../constants/roles";
import { assertStatusTransition, isValidStatusTransition } from "../domain/requestStatus";
import {
  canCreateRequest,
  canViewRequest,
  getRequestAccessLevel,
} from "../policies/requestAccess";
import { catalogRepository } from "../repositories/catalog.repository";
import {
  requestRepository,
  type RequestAccessContext,
} from "../repositories/request.repository";
import { recordAudit } from "./audit.service";
import {
  buildClarificationRequestedNotification,
  buildRequestCancelledNotification,
  buildRequestCreatedNotification,
  buildRequestRejectedNotification,
  buildRequestReviewedNotification,
  buildRequestSubmittedForReviewNotification,
  buildStatusChangedNotification,
  createNotification,
  notifyRoleHolders,
} from "./notification.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { createWithUniqueReference } from "../utils/requestReference";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type {
  CancelRequestInput,
  CreateRequestInput,
  ListRequestsQuery,
  UpdateRequestInput,
} from "../validators/request.validator";

export interface RequestSubject {
  userId: string;
  roles: readonly RoleCode[];
}

/**
 * Review-stage transitions are handled by this module. Assignment, work and
 * resolution transitions are deliberately reserved for their workflow
 * increments so PATCH cannot bypass those records.
 */
const PATCHABLE_TRANSITIONS = new Set([
  "SUBMITTED->UNDER_REVIEW",
  "UNDER_REVIEW->AWAITING_INFORMATION",
  "AWAITING_INFORMATION->UNDER_REVIEW",
  "UNDER_REVIEW->REJECTED",
  "REOPENED->UNDER_REVIEW",
]);

function requestNotFound(): ApiError {
  return new ApiError(404, "REQUEST_NOT_FOUND", "Service request was not found");
}

function forbidden(): ApiError {
  return new ApiError(403, "FORBIDDEN", "You do not have access to this service request");
}

function toAccessResource(context: RequestAccessContext) {
  return {
    requesterId: context.requesterId,
    currentAssigneeId: context.currentAssigneeId,
    activeAssignmentAssigneeIds: context.assignments
      .map((assignment) => assignment.assignedToUserId)
      .filter((value): value is string => Boolean(value)),
  };
}

function buildAccessScope(subject: RequestSubject): Prisma.ServiceRequestWhereInput | null {
  if (
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ALL) ||
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT) ||
    hasPermission(subject.roles, PERMISSIONS.ADMIN_REQUESTS)
  ) {
    return {};
  }

  const scopes: Prisma.ServiceRequestWhereInput[] = [];

  if (hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OWN)) {
    scopes.push({ requesterId: subject.userId });
  }

  if (hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ASSIGNED)) {
    scopes.push({
      OR: [
        { currentAssigneeId: subject.userId },
        {
          assignments: {
            some: { assignedToUserId: subject.userId, status: AssignmentStatus.ACTIVE },
          },
        },
      ],
    });
  }

  if (scopes.length === 0) return null;
  return scopes.length === 1 ? scopes[0] : { OR: scopes };
}

function parseDateBoundary(value: string, endOfDay: boolean): Date {
  const date = new Date(value);
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

function buildFilterWhere(query: ListRequestsQuery): Prisma.ServiceRequestWhereInput {
  const where: Prisma.ServiceRequestWhereInput = {};

  if (query.status) where.status = query.status;
  if (query.categoryId) where.categoryId = query.categoryId;
  if (query.priority) where.priority = query.priority;
  if (query.campusLocationId) where.campusLocationId = query.campusLocationId;
  if (query.teamId) where.currentTeamId = query.teamId;

  if (query.from || query.to) {
    where.submittedAt = {
      ...(query.from ? { gte: parseDateBoundary(query.from, false) } : {}),
      ...(query.to ? { lte: parseDateBoundary(query.to, true) } : {}),
    };
  }

  if (query.q) {
    where.OR = [
      { referenceNumber: { contains: query.q, mode: "insensitive" } },
      { title: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function createRequest(
  subject: RequestSubject,
  input: CreateRequestInput,
  meta: RequestMeta,
) {
  if (!canCreateRequest(subject)) {
    throw new ApiError(403, "FORBIDDEN", "Only requester roles may submit service requests");
  }

  const category = await catalogRepository.findCategoryById(input.categoryId);
  if (!category || !category.isActive) {
    throw new ApiError(400, "INVALID_CATEGORY", "Select an active service category");
  }

  if (input.serviceId) {
    const service = await catalogRepository.findServiceById(input.serviceId);
    if (!service || !service.isActive || service.categoryId !== input.categoryId) {
      throw new ApiError(
        400,
        "INVALID_SERVICE",
        "Select an active service that belongs to the chosen category",
      );
    }
  }

  if (input.campusLocationId) {
    const location = await catalogRepository.findLocationById(input.campusLocationId);
    if (!location || !location.isActive) {
      throw new ApiError(400, "INVALID_LOCATION", "Select an active campus location");
    }
  }

  const priority = input.priority ?? "MEDIUM";

  return createWithUniqueReference((reference) =>
    requestRepository.runInTransaction(async (tx) => {
      const created = await requestRepository.create(tx, {
        referenceNumber: reference,
        title: input.title,
        description: input.description,
        locationText: input.locationText,
        priority,
        status: RequestStatus.SUBMITTED,
        requester: { connect: { id: subject.userId } },
        category: { connect: { id: input.categoryId } },
        ...(input.serviceId ? { service: { connect: { id: input.serviceId } } } : {}),
        ...(input.campusLocationId
          ? { campusLocation: { connect: { id: input.campusLocationId } } }
          : {}),
      });

      await requestRepository.createStatusHistory(tx, {
        requestId: created.id,
        fromStatus: null,
        toStatus: RequestStatus.SUBMITTED,
        changedByUserId: subject.userId,
        reason: "Request submitted",
      });

      await recordAudit(tx, {
        actorUserId: subject.userId,
        action: AuditAction.REQUEST_SUBMITTED,
        entityType: "ServiceRequest",
        entityId: created.id,
        description: "Service request submitted",
        newValues: {
          referenceNumber: created.referenceNumber,
          categoryId: input.categoryId,
          priority,
          status: RequestStatus.SUBMITTED,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      await notifyRoleHolders(
        tx,
        [ROLE_CODES.COORDINATOR],
        (userId) =>
          buildRequestSubmittedForReviewNotification({
            recipientUserId: userId,
            requestId: created.id,
            referenceNumber: created.referenceNumber,
          }),
        { excludeUserIds: [subject.userId] },
      );

      await createNotification(
        tx,
        buildRequestCreatedNotification({
          recipientUserId: subject.userId,
          requestId: created.id,
          referenceNumber: created.referenceNumber,
        }),
      );

      return created;
    }),
  );
}

export async function listRequests(subject: RequestSubject, query: ListRequestsQuery) {
  const scope = buildAccessScope(subject);
  if (!scope) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to service requests");
  }

  const where: Prisma.ServiceRequestWhereInput = {
    AND: [scope, buildFilterWhere(query)],
  };
  const { page, pageSize, skip, take } = toPagination(query);

  const [items, total] = await Promise.all([
    requestRepository.list(where, skip, take, query.sort),
    requestRepository.count(where),
  ]);

  return buildPaginatedData(items, page, pageSize, total);
}

export async function getRequestById(subject: RequestSubject, requestId: string) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();

  if (!canViewRequest(subject, toAccessResource(context))) throw forbidden();

  const request = await requestRepository.findDetailById(requestId);
  if (!request) throw requestNotFound();
  return request;
}

export async function updateRequest(
  subject: RequestSubject,
  requestId: string,
  input: UpdateRequestInput,
  meta: RequestMeta,
) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();

  const level = getRequestAccessLevel(subject, toAccessResource(context));
  if (level === "NONE") throw forbidden();

  const isOwner = context.requesterId === subject.userId;
  const ownerEditable =
    isOwner &&
    (context.status === RequestStatus.SUBMITTED || context.status === RequestStatus.UNDER_REVIEW);
  const canSetPriority = hasPermission(subject.roles, PERMISSIONS.REQUEST_PRIORITY);

  const data: Prisma.ServiceRequestUpdateInput = {};
  const changedFields: string[] = [];
  let priorityChanged = false;
  let statusChanged = false;

  const requireOwnerEditable = (field: string) => {
    if (!ownerEditable) {
      throw new ApiError(
        403,
        "REQUEST_UPDATE_FORBIDDEN",
        `The requester cannot change ${field} at this lifecycle stage`,
      );
    }
  };

  if (input.title !== undefined) {
    requireOwnerEditable("title");
    data.title = input.title;
    changedFields.push("title");
  }

  if (input.description !== undefined) {
    requireOwnerEditable("description");
    data.description = input.description;
    changedFields.push("description");
  }

  if (input.locationText !== undefined) {
    requireOwnerEditable("locationText");
    data.locationText = input.locationText;
    changedFields.push("locationText");
  }

  if (input.categoryId !== undefined) {
    requireOwnerEditable("categoryId");
    const category = await catalogRepository.findCategoryById(input.categoryId);
    if (!category || !category.isActive) {
      throw new ApiError(400, "INVALID_CATEGORY", "Select an active service category");
    }
    data.category = { connect: { id: input.categoryId } };
    changedFields.push("categoryId");
  }

  if (input.serviceId !== undefined) {
    requireOwnerEditable("serviceId");
    if (input.serviceId === null) {
      data.service = { disconnect: true };
    } else {
      const service = await catalogRepository.findServiceById(input.serviceId);
      const targetCategoryId = input.categoryId ?? context.categoryId;
      if (!service || !service.isActive || service.categoryId !== targetCategoryId) {
        throw new ApiError(
          400,
          "INVALID_SERVICE",
          "Select an active service that belongs to the chosen category",
        );
      }
      data.service = { connect: { id: input.serviceId } };
    }
    changedFields.push("serviceId");
  } else if (input.categoryId !== undefined && context.serviceId) {
    // The category changed without an explicit service: keep the pair consistent.
    const currentService = await catalogRepository.findServiceById(context.serviceId);
    if (!currentService || currentService.categoryId !== input.categoryId) {
      data.service = { disconnect: true };
      changedFields.push("serviceId");
    }
  }

  if (input.campusLocationId !== undefined) {
    requireOwnerEditable("campusLocationId");
    if (input.campusLocationId === null) {
      data.campusLocation = { disconnect: true };
    } else {
      const location = await catalogRepository.findLocationById(input.campusLocationId);
      if (!location || !location.isActive) {
        throw new ApiError(400, "INVALID_LOCATION", "Select an active campus location");
      }
      data.campusLocation = { connect: { id: input.campusLocationId } };
    }
    changedFields.push("campusLocationId");
  }

  if (input.priority !== undefined && input.priority !== context.priority) {
    if (!ownerEditable && !canSetPriority) {
      throw new ApiError(403, "PRIORITY_CHANGE_FORBIDDEN", "You cannot change request priority");
    }
    if (!isOwner && !input.reason) {
      throw new ApiError(400, "REASON_REQUIRED", "A reason is required when changing priority");
    }
    data.priority = input.priority;
    priorityChanged = true;
  }

  if (input.status !== undefined) {
    assertStatusTransition(subject.roles, context.status, input.status);
    const key = `${context.status}->${input.status}`;
    if (!PATCHABLE_TRANSITIONS.has(key)) {
      throw new ApiError(
        409,
        "WORKFLOW_STEP_UNAVAILABLE",
        "This status change is handled by a dedicated workflow endpoint",
      );
    }
    if (input.status === RequestStatus.REJECTED && !input.reason) {
      throw new ApiError(400, "REASON_REQUIRED", "A reason is required when rejecting a request");
    }
    if (input.status === RequestStatus.AWAITING_INFORMATION) {
      const clarification = input.note ?? input.reason;
      if (!clarification) {
        throw new ApiError(400, "CLARIFICATION_MESSAGE_REQUIRED", "Describe the information needed");
      }
      data.clarificationMessage = clarification;
    }
    if (input.status === RequestStatus.REJECTED) {
      data.rejectionReason = input.reason ?? null;
    }
    if (input.status === RequestStatus.UNDER_REVIEW && !context.firstResponseAt) {
      data.firstResponseAt = new Date();
    }
    data.status = input.status;
    statusChanged = true;
  }

  if (Object.keys(data).length === 0) {
    throw new ApiError(400, "NOTHING_TO_UPDATE", "Provide at least one permitted change");
  }

  return requestRepository.runInTransaction(async (tx) => {
    const activeAssignments = await requestRepository.countActiveAssignments(tx, requestId);
    if (ownerEditable && activeAssignments > 0) {
      throw new ApiError(
        409,
        "REQUEST_LOCKED",
        "This request has been assigned and can no longer be edited by the requester",
      );
    }

    const updated = await requestRepository.update(tx, requestId, {
      ...data,
      lastActivityAt: new Date(),
    });

    if (statusChanged && input.status) {
      await requestRepository.createStatusHistory(tx, {
        requestId,
        fromStatus: context.status,
        toStatus: input.status,
        changedByUserId: subject.userId,
        reason: input.reason ?? null,
        notes: input.note ?? null,
      });
      await recordAudit(tx, {
        actorUserId: subject.userId,
        action: AuditAction.REQUEST_STATUS_CHANGED,
        entityType: "ServiceRequest",
        entityId: requestId,
        description: "Request status changed",
        oldValues: { status: context.status },
        newValues: { status: input.status, reason: input.reason ?? null },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    if (priorityChanged) {
      await recordAudit(tx, {
        actorUserId: subject.userId,
        action: AuditAction.REQUEST_PRIORITY_CHANGED,
        entityType: "ServiceRequest",
        entityId: requestId,
        description: "Request priority changed",
        oldValues: { priority: context.priority },
        newValues: { priority: input.priority, reason: input.reason ?? null },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    if (changedFields.length > 0) {
      await recordAudit(tx, {
        actorUserId: subject.userId,
        action: AuditAction.REQUEST_REVIEWED,
        entityType: "ServiceRequest",
        entityId: requestId,
        description: "Request details updated",
        newValues: { changedFields },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    if (statusChanged && input.status && context.requesterId !== subject.userId) {
      const base = {
        recipientUserId: context.requesterId,
        requestId,
        referenceNumber: updated.referenceNumber,
      };
      const notification =
        input.status === RequestStatus.UNDER_REVIEW
          ? buildRequestReviewedNotification(base)
          : input.status === RequestStatus.AWAITING_INFORMATION
            ? buildClarificationRequestedNotification({
                ...base,
                clarificationMessage: input.note ?? input.reason,
              })
            : input.status === RequestStatus.REJECTED
              ? buildRequestRejectedNotification(base)
              : buildStatusChangedNotification({ ...base, status: input.status });
      await createNotification(tx, notification);
    }

    return updated;
  });
}

export async function cancelRequest(
  subject: RequestSubject,
  requestId: string,
  input: CancelRequestInput,
  meta: RequestMeta,
) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();

  const isOwner = context.requesterId === subject.userId;
  const canOversee =
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ALL) ||
    hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT);

  if (!isOwner && !canOversee) {
    throw new ApiError(403, "FORBIDDEN", "You cannot cancel this service request");
  }

  if (!isValidStatusTransition(context.status, RequestStatus.CANCELLED)) {
    throw new ApiError(
      409,
      "REQUEST_NOT_CANCELLABLE",
      "This request can no longer be cancelled at its current status",
    );
  }

  assertStatusTransition(subject.roles, context.status, RequestStatus.CANCELLED);

  return requestRepository.runInTransaction(async (tx) => {
    const updated = await requestRepository.update(tx, requestId, {
      status: RequestStatus.CANCELLED,
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId,
      fromStatus: context.status,
      toStatus: RequestStatus.CANCELLED,
      changedByUserId: subject.userId,
      reason: `Cancelled: ${input.reason}`,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_CANCELLED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Service request cancelled",
      oldValues: { status: context.status },
      newValues: { status: RequestStatus.CANCELLED, reason: input.reason },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (context.requesterId !== subject.userId) {
      await createNotification(
        tx,
        buildRequestCancelledNotification({
          recipientUserId: context.requesterId,
          requestId,
          referenceNumber: updated.referenceNumber,
        }),
      );
    }

    return updated;
  });
}

export async function getRequestHistory(subject: RequestSubject, requestId: string) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();

  const level = getRequestAccessLevel(subject, toAccessResource(context));
  if (level === "NONE") throw forbidden();

  const [statusHistory, assignments, workUpdates] = await Promise.all([
    requestRepository.listStatusHistoryForTimeline(requestId),
    requestRepository.listAssignmentsForTimeline(requestId),
    requestRepository.listWorkUpdatesForTimeline(requestId),
  ]);

  const visibleWorkUpdates = workUpdates.filter(
    (entry) => level !== "OWN" || !entry.isInternal,
  );

  const timeline = [
    ...statusHistory.map((entry) => ({
      id: `status-${entry.id}`,
      type: "STATUS_CHANGED" as const,
      at: entry.changedAt,
      actor: entry.changedByUser,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      reason: entry.reason,
      notes: entry.notes,
    })),
    ...assignments.map((entry) => ({
      id: `assignment-${entry.id}`,
      type: "ASSIGNMENT" as const,
      at: entry.assignedAt,
      actor: entry.assignedByUser,
      status: entry.status,
      team: entry.serviceTeam,
      technician: entry.assignedToUser,
      reason: entry.reason,
      acceptedAt: entry.acceptedAt,
      completedAt: entry.completedAt,
      unassignedAt: entry.unassignedAt,
    })),
    ...visibleWorkUpdates.map((entry) => ({
      id: `work-${entry.id}`,
      type: "WORK_UPDATE" as const,
      at: entry.createdAt,
      actor: entry.author,
      note: entry.note,
      progressStatus: entry.progressStatus,
      internal: entry.isInternal,
      supportRequested: entry.supportRequested,
      escalationRequested: entry.escalationRequested,
    })),
  ].sort((left, right) => new Date(left.at).getTime() - new Date(right.at).getTime());

  return timeline;
}
