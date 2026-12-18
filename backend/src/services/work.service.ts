import { AuditAction, RequestStatus, ResolutionStatus } from "@prisma/client";
import { hasPermission, PERMISSIONS } from "../constants/permissions";
import { ROLE_CODES, type RoleCode } from "../constants/roles";
import { assertStatusTransition, isValidStatusTransition } from "../domain/requestStatus";
import { canViewRequest } from "../policies/requestAccess";
import { requestRepository, type RequestAccessContext } from "../repositories/request.repository";
import { workRepository, type RequestForWork } from "../repositories/work.repository";
import { recordAudit } from "./audit.service";
import {
  buildClarificationRequestedNotification,
  buildRequestResolvedNotification,
  buildRequesterResolutionApprovedNotification,
  buildResolutionApprovedNotification,
  buildResolutionAwaitingReviewNotification,
  buildResolutionRejectedNotification,
  buildWorkUpdateNotification,
  createNotification,
  notifyRoleHolders,
  notifyUsers,
} from "./notification.service";
import type { RequestMeta } from "./auth.service";
import { ApiError } from "../utils/apiError";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type {
  CloseRequestInput,
  CreateClarificationInput,
  CreateWorkUpdateInput,
  ReopenRequestInput,
  RespondClarificationInput,
  SubmitResolutionInput,
} from "../validators/work.validator";

export interface WorkSubject {
  userId: string;
  roles: readonly RoleCode[];
}

const WORKING_STATUSES: RequestStatus[] = [RequestStatus.IN_PROGRESS, RequestStatus.ESCALATED];

function forbidden(message = "You do not have permission to perform this action"): ApiError {
  return new ApiError(403, "FORBIDDEN", message);
}

function requestNotFound(): ApiError {
  return new ApiError(404, "REQUEST_NOT_FOUND", "Service request was not found");
}

function invalidWorkflowState(message: string): ApiError {
  return new ApiError(409, "INVALID_WORKFLOW_STATE", message);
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

async function assertRequestVisible(subject: WorkSubject, requestId: string) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();
  if (!canViewRequest(subject, toAccessResource(context))) {
    throw forbidden("You do not have access to this service request");
  }
  return context;
}

function activeAcceptedAssignment(request: RequestForWork) {
  return request.assignments.find((assignment) => assignment.acceptedAt) ?? null;
}

function assertAssignedTechnician(subject: WorkSubject, request: RequestForWork) {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_WORK)) throw forbidden();
  const assignment = request.assignments.find(
    (entry) => entry.assignedToUserId === subject.userId && entry.acceptedAt,
  );
  if (!assignment) {
    throw new ApiError(
      403,
      "ASSIGNMENT_NOT_ACCEPTED",
      "Only the accepted technician assigned to this request can perform this action",
    );
  }
  return assignment;
}

function assertWorkingStatus(request: RequestForWork) {
  if (!WORKING_STATUSES.includes(request.status)) {
    throw invalidWorkflowState("The request is not in a working status");
  }
}

export async function createWorkUpdate(
  subject: WorkSubject,
  requestId: string,
  input: CreateWorkUpdateInput,
  meta: RequestMeta,
) {
  return workRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, requestId);
    const request = await workRepository.findRequestForWork(tx, requestId);
    if (!request) throw requestNotFound();

    const assignment = assertAssignedTechnician(subject, request);
    assertWorkingStatus(request);

    const workUpdate = await workRepository.createWorkUpdate(tx, {
      requestId,
      assignmentId: assignment.id,
      authorId: subject.userId,
      note: input.note,
      progressStatus: input.progressStatus ?? null,
      isInternal: input.isInternal ?? false,
      supportRequested: input.supportRequested ?? false,
      escalationRequested: input.escalationRequested ?? false,
      timeSpentMinutes: input.timeSpentMinutes ?? null,
    });

    await requestRepository.update(tx, requestId, { lastActivityAt: new Date() });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_REVIEWED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Work update recorded by technician",
      newValues: {
        workUpdateId: workUpdate.id,
        progressStatus: input.progressStatus ?? null,
        isInternal: input.isInternal ?? false,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (!input.isInternal && request.requesterId !== subject.userId) {
      await createNotification(
        tx,
        buildWorkUpdateNotification({
          recipientUserId: request.requesterId,
          requestId,
          referenceNumber: request.referenceNumber,
        }),
      );
    }

    return workUpdate;
  });
}

export async function listWorkUpdates(subject: WorkSubject, requestId: string, page: number, pageSize: number) {
  await assertRequestVisible(subject, requestId);
  const { skip, take } = toPagination({ page, pageSize });

  const isRequesterScope =
    !hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ALL) &&
    !hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT) &&
    !hasPermission(subject.roles, PERMISSIONS.ADMIN_REQUESTS);

  // Internal notes are excluded in the query (not after pagination) so
  // requester pages and totals stay accurate.
  const scope = isRequesterScope ? { isInternal: false } : {};
  const [items, total] = await Promise.all([
    workRepository.listWorkUpdates(requestId, skip, take, scope),
    workRepository.countWorkUpdates(requestId, scope),
  ]);

  return buildPaginatedData(items, page, pageSize, total);
}

export async function requestClarification(
  subject: WorkSubject,
  requestId: string,
  input: CreateClarificationInput,
  meta: RequestMeta,
) {
  return workRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, requestId);
    const request = await workRepository.findRequestForWork(tx, requestId);
    if (!request) throw requestNotFound();

    if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_CLARIFY)) throw forbidden();
    const assignment = request.assignments.find(
      (entry) => entry.assignedToUserId === subject.userId && entry.acceptedAt,
    );
    if (!assignment) {
      throw new ApiError(403, "ASSIGNMENT_NOT_ACCEPTED", "Only the accepted technician can request clarification");
    }
    if (request.status !== RequestStatus.IN_PROGRESS) {
      throw invalidWorkflowState("Clarification can be requested while work is in progress");
    }
    if (await workRepository.findOpenClarification(tx, requestId)) {
      throw new ApiError(409, "CLARIFICATION_ALREADY_OPEN", "A clarification request is already open");
    }

    assertStatusTransition(subject.roles, request.status, RequestStatus.AWAITING_INFORMATION);

    const clarification = await workRepository.createClarification(tx, {
      requestId,
      assignmentId: assignment.id,
      requestedById: subject.userId,
      question: input.question,
    });

    await requestRepository.update(tx, requestId, {
      status: RequestStatus.AWAITING_INFORMATION,
      clarificationMessage: input.question,
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId,
      fromStatus: request.status,
      toStatus: RequestStatus.AWAITING_INFORMATION,
      changedByUserId: subject.userId,
      reason: "Clarification requested by technician",
      notes: input.question,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_CLARIFICATION_REQUESTED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Technician requested clarification",
      oldValues: { status: request.status },
      newValues: { status: RequestStatus.AWAITING_INFORMATION, clarificationId: clarification.id },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotification(
      tx,
      buildClarificationRequestedNotification({
        recipientUserId: request.requesterId,
        requestId,
        referenceNumber: request.referenceNumber,
        clarificationMessage: input.question,
      }),
    );

    return clarification;
  });
}

export async function listClarifications(subject: WorkSubject, requestId: string) {
  await assertRequestVisible(subject, requestId);
  return workRepository.listClarifications(requestId);
}

export async function respondToClarification(
  subject: WorkSubject,
  clarificationId: string,
  input: RespondClarificationInput,
  meta: RequestMeta,
) {
  return workRepository.runInTransaction(async (tx) => {
    const preview = await workRepository.findClarificationForAccess(tx, clarificationId);
    if (!preview) throw new ApiError(404, "CLARIFICATION_NOT_FOUND", "Clarification request was not found");

    await requestRepository.lockById(tx, preview.requestId);
    const clarification = await workRepository.findClarificationForAccess(tx, clarificationId);
    if (!clarification) throw new ApiError(404, "CLARIFICATION_NOT_FOUND", "Clarification request was not found");

    if (clarification.request.requesterId !== subject.userId) {
      throw forbidden("Only the requester who owns this request can respond");
    }
    if (clarification.status !== "OPEN") {
      throw new ApiError(409, "CLARIFICATION_NOT_OPEN", "This clarification request is no longer open");
    }

    const responded = await workRepository.respondToClarification(
      tx,
      clarificationId,
      subject.userId,
      input.response,
    );
    if (responded.count !== 1) {
      throw new ApiError(409, "CLARIFICATION_CONFLICT", "The clarification changed concurrently; reload and retry");
    }

    const activeAccepted = clarification.request.assignments.find((assignment) => assignment.acceptedAt);
    const nextStatus = activeAccepted ? RequestStatus.IN_PROGRESS : RequestStatus.UNDER_REVIEW;

    if (!isValidStatusTransition(clarification.request.status, nextStatus)) {
      throw invalidWorkflowState("The request cannot resume from its current status");
    }

    await requestRepository.update(tx, clarification.requestId, {
      status: nextStatus,
      clarificationMessage: null,
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId: clarification.requestId,
      fromStatus: clarification.request.status,
      toStatus: nextStatus,
      changedByUserId: subject.userId,
      reason: "Clarification provided by requester",
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_STATUS_CHANGED,
      entityType: "ServiceRequest",
      entityId: clarification.requestId,
      description: "Requester answered a clarification request",
      oldValues: { status: clarification.request.status },
      newValues: { status: nextStatus, clarificationId },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (activeAccepted?.assignedToUserId) {
      await createNotification(tx, {
        userId: activeAccepted.assignedToUserId,
        requestId: clarification.requestId,
        type: "REQUEST_CLARIFICATION_RESPONDED",
        title: "Clarification answered",
        message: `The requester answered your clarification request for ${clarification.request.referenceNumber}.`,
        payload: { referenceNumber: clarification.request.referenceNumber, clarificationId },
      });
    }

    return { id: clarificationId, status: "ANSWERED", response: input.response, requestStatus: nextStatus };
  });
}

export async function submitResolution(
  subject: WorkSubject,
  requestId: string,
  input: SubmitResolutionInput,
  meta: RequestMeta,
) {
  return workRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, requestId);
    const request = await workRepository.findRequestForWork(tx, requestId);
    if (!request) throw requestNotFound();

    if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_RESOLVE)) throw forbidden();
    const assignment = request.assignments.find(
      (entry) => entry.assignedToUserId === subject.userId && entry.acceptedAt,
    );
    if (!assignment) {
      throw new ApiError(403, "ASSIGNMENT_NOT_ACCEPTED", "Only the accepted technician can submit a resolution");
    }
    assertWorkingStatus(request);
    if (await workRepository.findSubmittedResolution(tx, requestId)) {
      throw new ApiError(409, "RESOLUTION_ALREADY_SUBMITTED", "A resolution is already awaiting review");
    }

    assertStatusTransition(subject.roles, request.status, RequestStatus.RESOLVED);

    const resolution = await workRepository.createResolution(tx, {
      requestId,
      assignmentId: assignment.id,
      submittedById: subject.userId,
      problemIdentified: input.problemIdentified,
      workCompleted: input.workCompleted,
      outcome: input.outcome,
      notes: input.notes ?? null,
    });

    await requestRepository.update(tx, requestId, {
      status: RequestStatus.RESOLVED,
      resolutionSummary: input.outcome,
      resolvedAt: new Date(),
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId,
      fromStatus: request.status,
      toStatus: RequestStatus.RESOLVED,
      changedByUserId: subject.userId,
      reason: "Resolution submitted for review",
      notes: input.outcome,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_RESOLVED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Technician submitted a resolution for review",
      oldValues: { status: request.status },
      newValues: { status: RequestStatus.RESOLVED, resolutionId: resolution.id },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotification(
      tx,
      buildRequestResolvedNotification({
        recipientUserId: request.requesterId,
        requestId,
        referenceNumber: request.referenceNumber,
      }),
    );

    await notifyRoleHolders(
      tx,
      [ROLE_CODES.COORDINATOR, ROLE_CODES.SUPERVISOR],
      (userId) =>
        buildResolutionAwaitingReviewNotification({
          recipientUserId: userId,
          requestId,
          referenceNumber: request.referenceNumber,
        }),
      { excludeUserIds: [subject.userId, request.requesterId] },
    );

    return resolution;
  });
}

export async function listResolutions(subject: WorkSubject, requestId: string) {
  await assertRequestVisible(subject, requestId);
  return workRepository.listResolutions(requestId);
}

export async function approveResolution(
  subject: WorkSubject,
  resolutionId: string,
  meta: RequestMeta,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.RESOLUTION_REVIEW)) throw forbidden();

  return workRepository.runInTransaction(async (tx) => {
    const preview = await workRepository.findResolutionForAccess(tx, resolutionId);
    if (!preview) throw new ApiError(404, "RESOLUTION_NOT_FOUND", "Resolution was not found");
    await requestRepository.lockById(tx, preview.requestId);

    const resolution = await workRepository.findResolutionForAccess(tx, resolutionId);
    if (!resolution) throw new ApiError(404, "RESOLUTION_NOT_FOUND", "Resolution was not found");
    if (resolution.status !== ResolutionStatus.SUBMITTED) {
      throw new ApiError(409, "RESOLUTION_ALREADY_REVIEWED", "This resolution has already been reviewed");
    }

    const reviewed = await workRepository.reviewResolution(
      tx,
      resolutionId,
      subject.userId,
      ResolutionStatus.APPROVED,
    );
    if (reviewed.count !== 1) {
      throw new ApiError(409, "RESOLUTION_ALREADY_REVIEWED", "This resolution has already been reviewed");
    }

    await requestRepository.update(tx, resolution.requestId, { lastActivityAt: new Date() });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_REVIEWED,
      entityType: "ServiceRequest",
      entityId: resolution.requestId,
      description: "Resolution approved",
      newValues: { resolutionId, decision: "APPROVED" },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (resolution.submittedById !== subject.userId) {
      await createNotification(
        tx,
        buildResolutionApprovedNotification({
          recipientUserId: resolution.submittedById,
          requestId: resolution.requestId,
          referenceNumber: resolution.request.referenceNumber,
        }),
      );
    }

    if (resolution.request.requesterId !== subject.userId) {
      await createNotification(
        tx,
        buildRequesterResolutionApprovedNotification({
          recipientUserId: resolution.request.requesterId,
          requestId: resolution.requestId,
          referenceNumber: resolution.request.referenceNumber,
        }),
      );
    }

    return { id: resolutionId, status: ResolutionStatus.APPROVED };
  });
}

export async function rejectResolution(
  subject: WorkSubject,
  resolutionId: string,
  reason: string,
  meta: RequestMeta,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.RESOLUTION_REVIEW)) throw forbidden();

  return workRepository.runInTransaction(async (tx) => {
    const preview = await workRepository.findResolutionForAccess(tx, resolutionId);
    if (!preview) throw new ApiError(404, "RESOLUTION_NOT_FOUND", "Resolution was not found");
    await requestRepository.lockById(tx, preview.requestId);

    const resolution = await workRepository.findResolutionForAccess(tx, resolutionId);
    if (!resolution) throw new ApiError(404, "RESOLUTION_NOT_FOUND", "Resolution was not found");
    if (resolution.status !== ResolutionStatus.SUBMITTED) {
      throw new ApiError(409, "RESOLUTION_ALREADY_REVIEWED", "This resolution has already been reviewed");
    }

    assertStatusTransition(subject.roles, resolution.request.status, RequestStatus.IN_PROGRESS);

    const reviewed = await workRepository.reviewResolution(
      tx,
      resolutionId,
      subject.userId,
      ResolutionStatus.REJECTED,
      reason,
    );
    if (reviewed.count !== 1) {
      throw new ApiError(409, "RESOLUTION_ALREADY_REVIEWED", "This resolution has already been reviewed");
    }

    await requestRepository.update(tx, resolution.requestId, {
      status: RequestStatus.IN_PROGRESS,
      resolvedAt: null,
      lastActivityAt: new Date(),
    });

    await requestRepository.createStatusHistory(tx, {
      requestId: resolution.requestId,
      fromStatus: resolution.request.status,
      toStatus: RequestStatus.IN_PROGRESS,
      changedByUserId: subject.userId,
      reason: "Resolution rejected; additional work required",
      notes: reason,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_REVIEWED,
      entityType: "ServiceRequest",
      entityId: resolution.requestId,
      description: "Resolution rejected",
      newValues: { resolutionId, decision: "REJECTED", reason },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await notifyUsers(
      tx,
      [...new Set([resolution.submittedById, resolution.request.requesterId])]
        .filter((userId) => userId !== subject.userId)
        .map((userId) =>
          buildResolutionRejectedNotification({
            recipientUserId: userId,
            requestId: resolution.requestId,
            referenceNumber: resolution.request.referenceNumber,
            reason,
          }),
        ),
    );

    return { id: resolutionId, status: ResolutionStatus.REJECTED, reason };
  });
}

export async function closeRequest(
  subject: WorkSubject,
  requestId: string,
  input: CloseRequestInput,
  meta: RequestMeta,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_CLOSE)) throw forbidden();

  return workRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, requestId);
    const request = await workRepository.findRequestForWork(tx, requestId);
    if (!request) throw requestNotFound();

    if (request.status !== RequestStatus.RESOLVED) {
      throw invalidWorkflowState("Only a resolved request can be closed");
    }
    const approved = await workRepository.countApprovedResolutions(requestId);
    if (approved === 0) {
      throw new ApiError(409, "RESOLUTION_NOT_APPROVED", "An approved resolution is required before closure");
    }

    assertStatusTransition(subject.roles, request.status, RequestStatus.CLOSED);

    const updated = await requestRepository.update(tx, requestId, {
      status: RequestStatus.CLOSED,
      closedAt: new Date(),
      closureNote: input.closureNote ?? null,
      lastActivityAt: new Date(),
    });

    await workRepository.completeActiveAssignment(tx, requestId, "Request closed after approved resolution");

    await requestRepository.createStatusHistory(tx, {
      requestId,
      fromStatus: request.status,
      toStatus: RequestStatus.CLOSED,
      changedByUserId: subject.userId,
      reason: "Request closed",
      notes: input.closureNote ?? null,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_CLOSED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Service request closed",
      oldValues: { status: request.status },
      newValues: { status: RequestStatus.CLOSED },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotification(tx, {
      userId: request.requesterId,
      requestId,
      type: "REQUEST_CLOSED",
      title: "Request closed",
      message: `Request ${request.referenceNumber} was closed after an approved resolution.`,
      payload: { referenceNumber: request.referenceNumber },
    });

    return updated;
  });
}

export async function reopenRequest(
  subject: WorkSubject,
  requestId: string,
  input: ReopenRequestInput,
  meta: RequestMeta,
) {
  if (!hasPermission(subject.roles, PERMISSIONS.REQUEST_REOPEN)) throw forbidden();

  return workRepository.runInTransaction(async (tx) => {
    await requestRepository.lockById(tx, requestId);
    const request = await workRepository.findRequestForWork(tx, requestId);
    if (!request) throw requestNotFound();

    assertStatusTransition(subject.roles, request.status, RequestStatus.REOPENED);

    const updated = await requestRepository.update(tx, requestId, {
      status: RequestStatus.REOPENED,
      resolvedAt: null,
      closedAt: null,
      currentAssigneeId: null,
      currentTeam: { disconnect: true },
      lastActivityAt: new Date(),
    });

    await workRepository.releaseActiveAssignment(tx, requestId, `Request reopened: ${input.reason}`);

    await requestRepository.createStatusHistory(tx, {
      requestId,
      fromStatus: request.status,
      toStatus: RequestStatus.REOPENED,
      changedByUserId: subject.userId,
      reason: "Request reopened",
      notes: input.reason,
    });

    await recordAudit(tx, {
      actorUserId: subject.userId,
      action: AuditAction.REQUEST_REOPENED,
      entityType: "ServiceRequest",
      entityId: requestId,
      description: "Service request reopened",
      oldValues: { status: request.status },
      newValues: { status: RequestStatus.REOPENED, reason: input.reason },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await createNotification(tx, {
      userId: request.requesterId,
      requestId,
      type: "REQUEST_REOPENED",
      title: "Request reopened",
      message: `Request ${request.referenceNumber} was reopened and returned for handling.`,
      payload: { referenceNumber: request.referenceNumber },
    });

    return updated;
  });
}

export async function getWorkHistory(subject: WorkSubject, requestId: string) {
  const context = await assertRequestVisible(subject, requestId);

  const requesterScope =
    !hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_ALL) &&
    !hasPermission(subject.roles, PERMISSIONS.REQUEST_READ_OVERSIGHT) &&
    !hasPermission(subject.roles, PERMISSIONS.ADMIN_REQUESTS);

  const [workUpdates, clarifications, resolutions, statusHistory, assignments] = await Promise.all([
    workRepository.listWorkUpdates(requestId, 0, 200),
    workRepository.listClarifications(requestId),
    workRepository.listResolutions(requestId),
    requestRepository.listStatusHistoryForTimeline(requestId),
    requestRepository.listAssignmentsForTimeline(requestId),
  ]);

  const timeline = [
    ...workUpdates
      .filter((entry) => !requesterScope || !entry.isInternal)
      .map((entry) => ({
        id: `work-${entry.id}`,
        type: "WORK_UPDATE",
        at: entry.createdAt,
        actor: entry.author,
        note: entry.note,
        progressStatus: entry.progressStatus,
        internal: entry.isInternal,
        timeSpentMinutes: entry.timeSpentMinutes,
      })),
    ...clarifications.map((entry) => ({
      id: `clarification-${entry.id}`,
      type: "CLARIFICATION",
      at: entry.createdAt,
      actor: entry.requestedBy,
      question: entry.question,
      status: entry.status,
      response: entry.response,
      respondedAt: entry.respondedAt,
      respondedBy: entry.respondedBy,
    })),
    ...resolutions.map((entry) => ({
      id: `resolution-${entry.id}`,
      type: "RESOLUTION",
      at: entry.submittedAt,
      actor: entry.submittedBy,
      status: entry.status,
      problemIdentified: entry.problemIdentified,
      workCompleted: entry.workCompleted,
      outcome: entry.outcome,
      notes: entry.notes,
      reviewedAt: entry.reviewedAt,
      reviewedBy: entry.reviewedBy,
      reviewReason: entry.reviewReason,
    })),
    ...statusHistory.map((entry) => ({
      id: `status-${entry.id}`,
      type: "STATUS_CHANGED",
      at: entry.changedAt,
      actor: entry.changedByUser,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      reason: entry.reason,
    })),
    ...assignments.map((entry) => ({
      id: `assignment-${entry.id}`,
      type: "ASSIGNMENT",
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
  ].sort((left, right) => new Date(left.at).getTime() - new Date(right.at).getTime());

  return { timeline };
}
