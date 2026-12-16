/** @typedef {import('./auth.js').RoleCode} RoleCode */
/** @typedef {import('./auth.js').AuthUser} AuthUser */
/** @typedef {'ACTIVE' | 'INACTIVE' | 'SUSPENDED'} UserAccountStatus */
/** @typedef {'SUBMITTED' | 'UNDER_REVIEW' | 'AWAITING_INFORMATION' | 'ASSIGNED' | 'IN_PROGRESS' | 'ESCALATED' | 'RESOLVED' | 'CLOSED' | 'REOPENED' | 'REJECTED' | 'CANCELLED'} RequestStatus */
/** @typedef {'LOW' | 'MEDIUM' | 'HIGH'} RequestPriority */
/** @typedef {{ page: number, pageSize: number, total: number, totalPages: number }} PaginationMeta */
/** @template T @typedef {{ items: T[], pagination: PaginationMeta }} PaginatedResponse<T> */
/** @typedef {{ id: string, fullName: string, email: string }} UserSummary */
/** @typedef {{ id: string, code: RoleCode, name: string, description: string | null, isSystem: boolean }} RoleDefinition */
/** @typedef {{ id: string, referenceNumber: string, title: string, locationText: string, priority: RequestPriority, status: RequestStatus, submittedAt: string, resolvedAt: string | null, closedAt: string | null, lastActivityAt: string, isEscalated: boolean, requester: UserSummary, category: { id: string, code: string, name: string }, campusLocation: { id: string, name: string, building: string | null, block: string | null } | null, currentTeam: { id: string, name: string } | null, currentAssignee: UserSummary | null }} ServiceRequestSummary */
/** @typedef {ServiceRequestSummary & { description: string, firstResponseAt: string | null, clarificationMessage: string | null, resolutionSummary: string | null, closureNote: string | null, rejectionReason: string | null, requester: UserSummary & { department: string | null }, assignments: Object[], statusHistory: Object[], workUpdates: Object[], feedback: Object[] }} ServiceRequestDetail */

export {};
