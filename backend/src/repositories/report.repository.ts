import { AssignmentStatus, Prisma } from "@prisma/client";
import { prisma } from "../config/db";

const detailSelect = {
  id: true,
  referenceNumber: true,
  title: true,
  status: true,
  priority: true,
  submittedAt: true,
  resolvedAt: true,
  closedAt: true,
  lastActivityAt: true,
  category: { select: { id: true, name: true } },
  campusLocation: { select: { id: true, name: true } },
  currentTeamId: true,
} satisfies Prisma.ServiceRequestSelect;

export type ReportDetailRow = Prisma.ServiceRequestGetPayload<{ select: typeof detailSelect }>;

const OPEN_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "AWAITING_INFORMATION",
  "ASSIGNED",
  "IN_PROGRESS",
  "ESCALATED",
  "REOPENED",
] as const;

export const REPORT_OPEN_STATUSES = OPEN_STATUSES;

export const reportRepository = {
  listDetailRequests(where: Prisma.ServiceRequestWhereInput, skip: number, take: number) {
    return prisma.serviceRequest.findMany({
      where,
      select: detailSelect,
      orderBy: { submittedAt: "desc" },
      skip,
      take,
    });
  },

  countDetailRequests(where: Prisma.ServiceRequestWhereInput) {
    return prisma.serviceRequest.count({ where });
  },

  averageFeedbackRating(where: Prisma.FeedbackWhereInput) {
    return prisma.feedback.aggregate({ where, _avg: { rating: true } });
  },

  async activeAssignmentsByRole() {
    const roles = await prisma.role.findMany({ select: { code: true, name: true } });
    const assignments = await prisma.assignment.findMany({
      where: { status: AssignmentStatus.ACTIVE, assignedToUserId: { not: null } },
      select: {
        assignedToUser: {
          select: {
            roles: {
              where: { isActive: true },
              select: { role: { select: { code: true } } },
            },
          },
        },
      },
    });

    const counts = new Map<string, number>();
    for (const assignment of assignments) {
      for (const entry of assignment.assignedToUser?.roles ?? []) {
        counts.set(entry.role.code, (counts.get(entry.role.code) ?? 0) + 1);
      }
    }

    return roles.map((role) => ({
      code: role.code,
      name: role.name,
      activeAssignments: counts.get(role.code) ?? 0,
    }));
  },

  async getDataset(where: Prisma.ServiceRequestWhereInput) {
    const [
      total,
      byStatus,
      byPriority,
      byCategory,
      byLocation,
      byTeam,
      durationRows,
      assignmentStatus,
      activeByTechnician,
      unassignedActive,
      assignmentRows,
      resolutionStatus,
      resolutionRows,
      monthlyRows,
      categoryStatus,
      teamStatus,
    ] = await Promise.all([
      prisma.serviceRequest.count({ where }),
      prisma.serviceRequest.groupBy({ by: ["status"], where, _count: { _all: true } }),
      prisma.serviceRequest.groupBy({ by: ["priority"], where, _count: { _all: true } }),
      prisma.serviceRequest.groupBy({ by: ["categoryId"], where, _count: { _all: true } }),
      prisma.serviceRequest.groupBy({ by: ["campusLocationId"], where, _count: { _all: true } }),
      prisma.serviceRequest.groupBy({ by: ["currentTeamId"], where, _count: { _all: true } }),
      prisma.serviceRequest.findMany({
        where: { ...where, resolvedAt: { not: null } },
        select: {
          submittedAt: true,
          resolvedAt: true,
          closedAt: true,
          categoryId: true,
          currentTeamId: true,
        },
      }),
      prisma.assignment.groupBy({
        by: ["status"],
        where: { request: where },
        _count: { _all: true },
      }),
      prisma.assignment.groupBy({
        by: ["assignedToUserId"],
        where: { status: AssignmentStatus.ACTIVE, request: where },
        _count: { _all: true },
      }),
      prisma.serviceRequest.count({
        where: {
          AND: [
            where,
            { status: { in: [...OPEN_STATUSES] } },
            { assignments: { none: { status: AssignmentStatus.ACTIVE } } },
          ],
        },
      }),
      prisma.assignment.findMany({
        where: { request: where },
        select: {
          id: true,
          assignedToUserId: true,
          status: true,
          assignedAt: true,
          acceptedAt: true,
          completedAt: true,
          unassignedAt: true,
          request: {
            select: { id: true, status: true, submittedAt: true, resolvedAt: true },
          },
        },
      }),
      prisma.resolution.groupBy({
        by: ["status"],
        where: { request: where },
        _count: { _all: true },
      }),
      prisma.resolution.findMany({
        where: { request: where },
        select: {
          id: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          submittedById: true,
        },
      }),
      prisma.serviceRequest.findMany({
        where,
        select: { submittedAt: true, resolvedAt: true },
      }),
      prisma.serviceRequest.groupBy({
        by: ["categoryId", "status"],
        where,
        _count: { _all: true },
      }),
      prisma.serviceRequest.groupBy({
        by: ["currentTeamId", "status"],
        where,
        _count: { _all: true },
      }),
    ]);

    const categoryIds = [
      ...new Set([
        ...byCategory.map((entry) => entry.categoryId),
        ...categoryStatus.map((entry) => entry.categoryId),
      ]),
    ];
    const locationIds = [...new Set(byLocation.map((entry) => entry.campusLocationId))];
    const teamIds = [
      ...new Set([...byTeam.map((entry) => entry.currentTeamId), ...teamStatus.map((entry) => entry.currentTeamId)]),
    ];
    const technicianIds = [
      ...new Set([
        ...activeByTechnician.map((entry) => entry.assignedToUserId),
        ...assignmentRows.map((entry) => entry.assignedToUserId),
      ].filter(Boolean)),
    ];

    const [categories, locations, teams, technicians] = await Promise.all([
      prisma.serviceCategory.findMany({ where: { id: { in: categoryIds.filter((id): id is string => Boolean(id)) } }, select: { id: true, name: true } }),
      prisma.campusLocation.findMany({ where: { id: { in: locationIds.filter((id): id is string => Boolean(id)) } }, select: { id: true, name: true } }),
      prisma.serviceTeam.findMany({ where: { id: { in: teamIds.filter((id): id is string => Boolean(id)) } }, select: { id: true, name: true } }),
      prisma.user.findMany({ where: { id: { in: technicianIds as string[] } }, select: { id: true, fullName: true, department: true } }),
    ]);

    return {
      total,
      byStatus,
      byPriority,
      byCategory,
      byLocation,
      byTeam,
      durationRows,
      assignmentStatus,
      activeByTechnician,
      unassignedActive,
      assignmentRows,
      resolutionStatus,
      resolutionRows,
      monthlyRows,
      categoryStatus,
      teamStatus,
      categories,
      locations,
      teams,
      technicians,
    };
  },
};
