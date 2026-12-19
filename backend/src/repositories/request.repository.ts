import { AssignmentStatus, Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

const requesterSummarySelect = {
  id: true,
  fullName: true,
  department: true,
} satisfies Prisma.UserSelect;

const requestSummarySelect = {
  id: true,
  referenceNumber: true,
  title: true,
  locationText: true,
  priority: true,
  status: true,
  submittedAt: true,
  lastActivityAt: true,
  requester: { select: requesterSummarySelect },
  category: { select: { id: true, code: true, name: true } },
  service: { select: { id: true, name: true } },
  currentTeam: { select: { id: true, name: true } },
  assignments: {
    where: { status: AssignmentStatus.ACTIVE },
    orderBy: { assignedAt: "desc" },
    take: 1,
    select: {
      id: true,
      status: true,
      assignedAt: true,
      acceptedAt: true,
      assignedToUser: { select: { id: true, fullName: true } },
      serviceTeam: { select: { id: true, name: true } },
    },
  },
  resolvedAt: true,
  closedAt: true,
  campusLocation: { select: { id: true, name: true, building: true, block: true } },
} satisfies Prisma.ServiceRequestSelect;

const assignmentSummarySelect = {
  id: true,
  status: true,
  assignedAt: true,
  acceptedAt: true,
  completedAt: true,
  unassignedAt: true,
  reason: true,
  assignedToUser: { select: { id: true, fullName: true } },
  serviceTeam: { select: { id: true, name: true } },
} satisfies Prisma.AssignmentSelect;

const statusHistorySelect = {
  id: true,
  fromStatus: true,
  toStatus: true,
  reason: true,
  notes: true,
  changedAt: true,
  changedByUser: { select: { id: true, fullName: true } },
} satisfies Prisma.StatusHistorySelect;

const requestDetailSelect = {
  ...requestSummarySelect,
  description: true,
  firstResponseAt: true,
  resolvedAt: true,
  closedAt: true,
  isEscalated: true,
  clarificationMessage: true,
  resolutionSummary: true,
  closureNote: true,
  rejectionReason: true,
  currentAssigneeId: true,
  currentTeamId: true,
  createdAt: true,
  updatedAt: true,
  assignments: {
    orderBy: { assignedAt: "desc" },
    take: 1,
    select: assignmentSummarySelect,
  },
  statusHistory: {
    orderBy: { changedAt: "asc" },
    select: statusHistorySelect,
  },
  attachments: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      fileSizeBytes: true,
      createdAt: true,
      uploadedBy: { select: { id: true, fullName: true } },
    },
  },
} satisfies Prisma.ServiceRequestSelect;

const requestAccessSelect = {
  id: true,
  requesterId: true,
  categoryId: true,
  serviceId: true,
  status: true,
  priority: true,
  firstResponseAt: true,
  currentAssigneeId: true,
  assignments: {
    where: { status: AssignmentStatus.ACTIVE },
    select: { assignedToUserId: true },
  },
} satisfies Prisma.ServiceRequestSelect;

const assignmentTimelineSelect = {
  ...assignmentSummarySelect,
  assignedByUser: { select: { id: true, fullName: true } },
} satisfies Prisma.AssignmentSelect;

const workUpdateTimelineSelect = {
  id: true,
  note: true,
  progressStatus: true,
  isInternal: true,
  supportRequested: true,
  escalationRequested: true,
  createdAt: true,
  author: { select: { id: true, fullName: true } },
} satisfies Prisma.WorkUpdateSelect;

export type RequestSummary = Prisma.ServiceRequestGetPayload<{ select: typeof requestSummarySelect }>;
export type RequestDetail = Prisma.ServiceRequestGetPayload<{ select: typeof requestDetailSelect }>;
export type RequestAccessContext = Prisma.ServiceRequestGetPayload<{
  select: typeof requestAccessSelect;
}>;
export type StatusHistoryEntry = Prisma.StatusHistoryGetPayload<{
  select: typeof statusHistorySelect;
}>;
export type AssignmentTimelineEntry = Prisma.AssignmentGetPayload<{
  select: typeof assignmentTimelineSelect;
}>;
export type WorkUpdateTimelineEntry = Prisma.WorkUpdateGetPayload<{
  select: typeof workUpdateTimelineSelect;
}>;

function orderByFor(sort?: "newest" | "oldest"): Prisma.ServiceRequestOrderByWithRelationInput {
  return { submittedAt: sort === "oldest" ? "asc" : "desc" };
}

export const requestRepository = {
  runInTransaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T> {
    return prisma.$transaction((tx) => work(tx));
  },

  create(tx: DbClient, data: Prisma.ServiceRequestCreateInput): Promise<RequestDetail> {
    return tx.serviceRequest.create({ data, select: requestDetailSelect });
  },

  findDetailById(requestId: string): Promise<RequestDetail | null> {
    return prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: requestDetailSelect,
    });
  },

  findAccessContextById(requestId: string): Promise<RequestAccessContext | null> {
    return prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: requestAccessSelect,
    });
  },

  update(
    tx: DbClient,
    requestId: string,
    data: Prisma.ServiceRequestUpdateInput,
  ): Promise<RequestDetail> {
    return tx.serviceRequest.update({ where: { id: requestId }, data, select: requestDetailSelect });
  },

  createStatusHistory(
    tx: DbClient,
    data: Prisma.StatusHistoryUncheckedCreateInput,
  ) {
    return tx.statusHistory.create({ data });
  },

  countActiveAssignments(tx: DbClient, requestId: string) {
    return tx.assignment.count({
      where: {
        requestId,
        status: AssignmentStatus.ACTIVE,
        completedAt: null,
        unassignedAt: null,
      },
    });
  },

  /**
   * Serialises assignment mutations for one request by locking its row until
   * the surrounding transaction ends. PostgreSQL `FOR UPDATE`; no data change.
   */
  lockById(tx: DbClient, requestId: string): Promise<unknown> {
    return tx.$queryRaw`SELECT id FROM service_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
  },

  list(
    where: Prisma.ServiceRequestWhereInput,
    skip: number,
    take: number,
    sort?: "newest" | "oldest",
  ): Promise<RequestSummary[]> {
    return prisma.serviceRequest.findMany({
      where,
      select: requestSummarySelect,
      orderBy: orderByFor(sort),
      skip,
      take,
    });
  },

  count(where: Prisma.ServiceRequestWhereInput): Promise<number> {
    return prisma.serviceRequest.count({ where });
  },

  listStatusHistoryForTimeline(requestId: string): Promise<StatusHistoryEntry[]> {
    return prisma.statusHistory.findMany({
      where: { requestId },
      select: statusHistorySelect,
      orderBy: { changedAt: "asc" },
    });
  },

  listAssignmentsForTimeline(requestId: string): Promise<AssignmentTimelineEntry[]> {
    return prisma.assignment.findMany({
      where: { requestId },
      select: assignmentTimelineSelect,
      orderBy: { assignedAt: "asc" },
    });
  },

  listWorkUpdatesForTimeline(requestId: string): Promise<WorkUpdateTimelineEntry[]> {
    return prisma.workUpdate.findMany({
      where: { requestId },
      select: workUpdateTimelineSelect,
      orderBy: { createdAt: "asc" },
    });
  },
};
