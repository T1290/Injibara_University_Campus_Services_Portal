/** Pure helpers for report query construction and display. */
export const REPORT_FILTER_KEYS = Object.freeze([
  'from',
  'to',
  'categoryId',
  'locationId',
  'teamId',
  'status',
  'priority',
  'technicianId',
  'reference',
]);

export function buildReportParams(filters = {}) {
  if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) {
    throw new Error('The start date must be before the end date.');
  }

  const params = {};
  for (const key of REPORT_FILTER_KEYS) {
    const value = filters[key];
    if (value === undefined || value === null) continue;
    const trimmed = typeof value === 'string' ? value.trim() : value;
    if (trimmed === '') continue;
    params[key] = trimmed;
  }
  return params;
}

export function normalizeOverview(payload) {
  const distributions = payload?.distributions ?? {};
  return {
    summary: payload?.summary ?? {},
    distributions: {
      byStatus: Array.isArray(distributions.byStatus) ? distributions.byStatus : [],
      byPriority: Array.isArray(distributions.byPriority) ? distributions.byPriority : [],
      byCategory: Array.isArray(distributions.byCategory) ? distributions.byCategory : [],
      byLocation: Array.isArray(distributions.byLocation) ? distributions.byLocation : [],
    },
    trends: Array.isArray(payload?.trends) ? payload.trends : [],
  };
}

export function maxTrendValue(trends = []) {
  const values = trends.flatMap((entry) => [entry?.submitted ?? 0, entry?.resolved ?? 0]);
  return Math.max(1, ...values);
}

export function formatPercent(value) {
  return typeof value === 'number' && Number.isFinite(value) ? `${value}%` : 'N/A';
}

export function formatHours(value) {
  return typeof value === 'number' && Number.isFinite(value) ? `${value} h` : 'N/A';
}

export function formatCount(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '0';
}

export const REPORT_ROLE_CODES = Object.freeze([
  'COORDINATOR',
  'SUPERVISOR',
  'MANAGEMENT',
  'SYSTEM_ADMIN',
]);

export function canAccessReports(roles = []) {
  const codes = roles.map((entry) => (typeof entry === 'string' ? entry : entry?.code));
  return codes.some((code) => REPORT_ROLE_CODES.includes(code));
}

export function normalizeAssignmentReport(payload) {
  return {
    assignmentsByStatus: payload?.assignmentsByStatus ?? {},
    activeAssignments: payload?.activeAssignments ?? 0,
    unassignedActiveRequests: payload?.unassignedActiveRequests ?? 0,
    averageAcceptanceHours: payload?.averageAcceptanceHours ?? null,
    technicianWorkload: Array.isArray(payload?.technicianWorkload) ? payload.technicianWorkload : [],
  };
}

export function normalizeTechnicianPerformance(payload) {
  return {
    note: typeof payload?.note === 'string' ? payload.note : '',
    technicians: Array.isArray(payload?.technicians) ? payload.technicians : [],
  };
}

export function normalizeResolutionPerformance(payload) {
  return {
    resolutionsByStatus: payload?.resolutionsByStatus ?? {},
    totalSubmitted: payload?.totalSubmitted ?? 0,
    averageReviewHours: payload?.averageReviewHours ?? null,
    rejectedResolutions: payload?.rejectedResolutions ?? 0,
  };
}

export function normalizeServicePerformance(payload) {
  return {
    byCategory: Array.isArray(payload?.byCategory) ? payload.byCategory : [],
    byTeam: Array.isArray(payload?.byTeam) ? payload.byTeam : [],
    averageResolutionHoursByTeam: Array.isArray(payload?.averageResolutionHoursByTeam)
      ? payload.averageResolutionHoursByTeam
      : [],
  };
}
