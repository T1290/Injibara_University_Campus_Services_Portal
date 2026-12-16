import { Prisma, RequestStatus } from "@prisma/client";
import { buildMonthlyActivity } from "./admin.service";
import { REPORT_OPEN_STATUSES, reportRepository } from "../repositories/report.repository";
import { buildPaginatedData } from "../utils/response";
import { toPagination } from "../validators/pagination.validator";
import type { ReportDetailQuery, ReportFilters } from "../validators/report.validator";

const RESOLVED_STATUSES: RequestStatus[] = [RequestStatus.RESOLVED, RequestStatus.CLOSED];

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function hoursBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / 3_600_000;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/**
 * Completion rate = CLOSED / eligible * 100, where eligible = all requests in
 * the filtered set except CANCELLED (a requester withdrawal is not a service
 * failure). Resolution rate additionally counts RESOLVED (awaiting closure).
 */
export function computeCompletionRate(closed: number, eligible: number): number {
  return eligible > 0 ? round1((closed / eligible) * 100) : 0;
}

export function computeResolutionRate(resolvedOrClosed: number, eligible: number): number {
  return eligible > 0 ? round1((resolvedOrClosed / eligible) * 100) : 0;
}

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  // Spreadsheet formula-injection protection.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

function endOfDay(value: string): Date {
  const date = new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) date.setUTCHours(23, 59, 59, 999);
  return date;
}

export function buildRequestWhere(filters: ReportFilters): Prisma.ServiceRequestWhereInput {
  const where: Prisma.ServiceRequestWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.categoryId) where.categoryId = filters.categoryId;
  if (filters.locationId) where.campusLocationId = filters.locationId;
  if (filters.teamId) where.currentTeamId = filters.teamId;
  if (filters.technicianId) {
    where.assignments = { some: { assignedToUserId: filters.technicianId } };
  }
  if (filters.reference) {
    where.referenceNumber = { contains: filters.reference, mode: "insensitive" };
  }
  if (filters.from || filters.to) {
    where.submittedAt = {
      ...(filters.from ? { gte: new Date(filters.from) } : {}),
      ...(filters.to ? { lte: endOfDay(filters.to) } : {}),
    };
  }
  return where;
}

function statusCounts(
  entries: ReadonlyArray<{ status: RequestStatus; _count: { _all: number } }>,
): Partial<Record<RequestStatus, number>> {
  return Object.fromEntries(entries.map((entry) => [entry.status, entry._count._all]));
}

function nameMap(
  rows: ReadonlyArray<{ id: string; name?: string; fullName?: string }>,
): Map<string, string> {
  return new Map(rows.map((row) => [row.id, row.name ?? row.fullName ?? "Unknown"]));
}

export async function getOverview(filters: ReportFilters) {
  const dataset = await reportRepository.getDataset(buildRequestWhere(filters));
  const counts = statusCounts(dataset.byStatus);
  const total = dataset.total;
  const resolved = counts.RESOLVED ?? 0;
  const closed = counts.CLOSED ?? 0;
  const cancelled = counts.CANCELLED ?? 0;
  const eligible = Math.max(total - cancelled, 0);
  const durations = dataset.durationRows
    .filter((row) => row.resolvedAt !== null)
    .map((row) => hoursBetween(row.submittedAt, row.resolvedAt as Date));

  const categories = nameMap(dataset.categories);
  const locations = nameMap(dataset.locations);

  return {
    filters,
    summary: {
      totalRequests: total,
      newRequests: counts.SUBMITTED ?? 0,
      underReview: counts.UNDER_REVIEW ?? 0,
      awaitingInformation: counts.AWAITING_INFORMATION ?? 0,
      assigned: counts.ASSIGNED ?? 0,
      inProgress: counts.IN_PROGRESS ?? 0,
      escalated: counts.ESCALATED ?? 0,
      resolved: resolved,
      closed: closed,
      rejected: counts.REJECTED ?? 0,
      cancelled: cancelled,
      reopened: counts.REOPENED ?? 0,
      pendingRequests:
        (counts.SUBMITTED ?? 0) + (counts.UNDER_REVIEW ?? 0) + (counts.AWAITING_INFORMATION ?? 0),
      eligibleRequests: eligible,
      averageResolutionHours: average(durations),
      resolutionRatePercent: computeResolutionRate(resolved + closed, eligible),
      completionRatePercent: computeCompletionRate(closed, eligible),
    },
    distributions: {
      byStatus: dataset.byStatus.map((entry) => ({ status: entry.status, count: entry._count._all })),
      byPriority: dataset.byPriority.map((entry) => ({
        priority: entry.priority,
        count: entry._count._all,
      })),
      byCategory: dataset.byCategory
        .map((entry) => ({
          id: entry.categoryId,
          name: categories.get(entry.categoryId) ?? "Unknown category",
          count: entry._count._all,
        }))
        .sort((left, right) => right.count - left.count),
      byLocation: dataset.byLocation
        .map((entry) => ({
          id: entry.campusLocationId,
          name: entry.campusLocationId
            ? locations.get(entry.campusLocationId) ?? "Unknown location"
            : "Unspecified location",
          count: entry._count._all,
        }))
        .sort((left, right) => right.count - left.count),
    },
    trends: buildMonthlyActivity(dataset.monthlyRows),
  };
}

export async function getRequestReport(query: ReportDetailQuery) {
  const where = buildRequestWhere(query);
  const { page, pageSize, skip, take } = toPagination(query);
  const [items, total] = await Promise.all([
    reportRepository.listDetailRequests(where, skip, take),
    reportRepository.countDetailRequests(where),
  ]);
  return buildPaginatedData(items, page, pageSize, total);
}

export async function getAssignmentReport(filters: ReportFilters) {
  const dataset = await reportRepository.getDataset(buildRequestWhere(filters));
  const statuses = Object.fromEntries(
    dataset.assignmentStatus.map((entry) => [entry.status, entry._count._all]),
  );
  const technicians = nameMap(dataset.technicians);
  const acceptanceHours = dataset.assignmentRows
    .filter((row) => row.acceptedAt !== null)
    .map((row) => hoursBetween(row.assignedAt, row.acceptedAt as Date));

  return {
    assignmentsByStatus: statuses,
    activeAssignments: statuses.ACTIVE ?? 0,
    unassignedActiveRequests: dataset.unassignedActive,
    averageAcceptanceHours: average(acceptanceHours),
    technicianWorkload: dataset.activeByTechnician
      .filter((entry) => entry.assignedToUserId)
      .map((entry) => ({
        technicianId: entry.assignedToUserId,
        fullName: technicians.get(entry.assignedToUserId as string) ?? "Unknown technician",
        activeAssignments: entry._count._all,
      }))
      .sort((left, right) => right.activeAssignments - left.activeAssignments),
  };
}

export async function getTechnicianPerformance(filters: ReportFilters) {
  const dataset = await reportRepository.getDataset(buildRequestWhere(filters));
  const technicians = nameMap(dataset.technicians);
  const grouped = new Map<string, typeof dataset.assignmentRows>();

  for (const row of dataset.assignmentRows) {
    if (!row.assignedToUserId) continue;
    const current = grouped.get(row.assignedToUserId) ?? [];
    current.push(row);
    grouped.set(row.assignedToUserId, current);
  }

  return {
    note: "Workload statistics only. These figures are not a ranking or a performance evaluation.",
    technicians: [...grouped.entries()]
      .map(([technicianId, rows]) => ({
        technicianId,
        fullName: technicians.get(technicianId) ?? "Unknown technician",
        assigned: rows.length,
        accepted: rows.filter((row) => row.acceptedAt !== null).length,
        declined: rows.filter((row) => row.status === "CANCELLED").length,
        completed: rows.filter((row) => row.status === "COMPLETED").length,
        active: rows.filter((row) => row.status === "ACTIVE").length,
        averageResolutionHours: average(
          rows
            .filter((row) => row.request.resolvedAt !== null)
            .map((row) =>
              hoursBetween(row.acceptedAt ?? row.assignedAt, row.request.resolvedAt as Date),
            ),
        ),
        currentlyReopenedRequests: rows.filter((row) => row.request.status === "REOPENED").length,
      }))
      .sort((left, right) => right.assigned - left.assigned),
  };
}

export async function getResolutionPerformance(filters: ReportFilters) {
  const dataset = await reportRepository.getDataset(buildRequestWhere(filters));
  const statuses = Object.fromEntries(
    dataset.resolutionStatus.map((entry) => [entry.status, entry._count._all]),
  );
  const reviewHours = dataset.resolutionRows
    .filter((row) => row.reviewedAt !== null)
    .map((row) => hoursBetween(row.submittedAt, row.reviewedAt as Date));

  return {
    resolutionsByStatus: statuses,
    totalSubmitted: dataset.resolutionRows.length,
    averageReviewHours: average(reviewHours),
    rejectedResolutions: statuses.REJECTED ?? 0,
  };
}

export async function getServicePerformance(filters: ReportFilters) {
  const dataset = await reportRepository.getDataset(buildRequestWhere(filters));
  const categories = nameMap(dataset.categories);
  const teams = nameMap(dataset.teams);
  const openSet = new Set<string>(REPORT_OPEN_STATUSES);
  const resolvedSet = new Set<string>(RESOLVED_STATUSES);

  function group(
    rows: ReadonlyArray<{ status: RequestStatus; _count: { _all: number } } & Record<string, unknown>>,
    key: string,
    names: Map<string, string>,
    idKey: string,
  ) {
    const accumulator = new Map<string, { id: string; name: string; total: number; active: number; resolved: number }>();
    for (const row of rows) {
      const id = row[idKey] as string | null;
      if (!id) continue;
      const entry = accumulator.get(id) ?? {
        id,
        name: names.get(id) ?? "Unknown",
        total: 0,
        active: 0,
        resolved: 0,
      };
      entry.total += row._count._all;
      if (openSet.has(row.status)) entry.active += row._count._all;
      if (resolvedSet.has(row.status)) entry.resolved += row._count._all;
      accumulator.set(id, entry);
    }
    return [...accumulator.values()].sort((left, right) => right.total - left.total);
  }

  const durationGroups = new Map<string, number[]>();
  for (const row of dataset.durationRows) {
    if (!row.resolvedAt) continue;
    const key = row.currentTeamId ?? "unassigned";
    const list = durationGroups.get(key) ?? [];
    list.push(hoursBetween(row.submittedAt, row.resolvedAt));
    durationGroups.set(key, list);
  }

  return {
    byCategory: group(dataset.categoryStatus.map((row) => ({ ...row, categoryId: row.categoryId })), "categoryId", categories, "categoryId"),
    byTeam: group(dataset.teamStatus.map((row) => ({ ...row, currentTeamId: row.currentTeamId })), "currentTeamId", teams, "currentTeamId"),
    averageResolutionHoursByTeam: [...durationGroups.entries()].map(([teamId, hours]) => ({
      teamId: teamId === "unassigned" ? null : teamId,
      name: teamId === "unassigned" ? "Unassigned" : teams.get(teamId) ?? "Unknown team",
      averageHours: average(hours),
    })),
  };
}

export async function exportRequestsCsv(filters: ReportFilters): Promise<string> {
  const rows = await reportRepository.listDetailRequests(buildRequestWhere(filters), 0, 5000);

  return toCsv(
    [
      "Reference",
      "Title",
      "Category",
      "Location",
      "Status",
      "Priority",
      "Submitted At",
      "Resolved At",
      "Closed At",
    ],
    rows.map((row) => [
      row.referenceNumber,
      row.title,
      row.category.name,
      row.campusLocation?.name ?? "",
      row.status,
      row.priority,
      row.submittedAt,
      row.resolvedAt,
      row.closedAt,
    ]),
  );
}

export async function getAdminReport(filters: ReportFilters) {
  const where = buildRequestWhere(filters);
  const dataset = await reportRepository.getDataset(where);
  const counts = statusCounts(dataset.byStatus);
  const durations = dataset.durationRows
    .filter((row) => row.resolvedAt !== null)
    .map((row) => hoursBetween(row.submittedAt, row.resolvedAt as Date));
  const feedback = await reportRepository.averageFeedbackRating({ request: where });
  const categories = nameMap(dataset.categories);
  const teams = nameMap(dataset.teams);
  const resolvedSet = new Set<string>(RESOLVED_STATUSES);
  const openSet = new Set<string>(REPORT_OPEN_STATUSES);

  const categoryAccumulator = new Map<string, { id: string; name: string; total: number; open: number; resolved: number }>();
  for (const row of dataset.categoryStatus) {
    if (!row.categoryId) continue;
    const entry = categoryAccumulator.get(row.categoryId) ?? {
      id: row.categoryId,
      name: categories.get(row.categoryId) ?? "Unknown category",
      total: 0,
      open: 0,
      resolved: 0,
    };
    entry.total += row._count._all;
    if (openSet.has(row.status)) entry.open += row._count._all;
    if (resolvedSet.has(row.status)) entry.resolved += row._count._all;
    categoryAccumulator.set(row.categoryId, entry);
  }

  const teamAccumulator = new Map<string, { id: string; name: string; total: number; active: number; resolved: number }>();
  for (const row of dataset.teamStatus) {
    if (!row.currentTeamId) continue;
    const entry = teamAccumulator.get(row.currentTeamId) ?? {
      id: row.currentTeamId,
      name: teams.get(row.currentTeamId) ?? "Unknown team",
      total: 0,
      active: 0,
      resolved: 0,
    };
    entry.total += row._count._all;
    if (openSet.has(row.status)) entry.active += row._count._all;
    if (resolvedSet.has(row.status)) entry.resolved += row._count._all;
    teamAccumulator.set(row.currentTeamId, entry);
  }

  const roles = await reportRepository.activeAssignmentsByRole();

  return {
    metrics: {
      totalRequests: dataset.total,
      resolvedRequests: (counts.RESOLVED ?? 0) + (counts.CLOSED ?? 0),
      resolutionRatePercent:
        dataset.total > 0
          ? round1((((counts.RESOLVED ?? 0) + (counts.CLOSED ?? 0)) / dataset.total) * 100)
          : null,
      averageResolutionHours: average(durations),
      averageRating: feedback._avg.rating !== null ? round1(feedback._avg.rating) : null,
    },
    byCategory: [...categoryAccumulator.values()].sort((left, right) => right.total - left.total),
    byTeam: [...teamAccumulator.values()].sort((left, right) => right.total - left.total),
    byStatus: dataset.byStatus.map((entry) => ({ status: entry.status, count: entry._count._all })),
    byPriority: dataset.byPriority.map((entry) => ({
      priority: entry.priority,
      count: entry._count._all,
    })),
    usersByRole: roles,
  };
}
