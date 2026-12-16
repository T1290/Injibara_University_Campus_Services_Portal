export const ROLES = Object.freeze({
  STUDENT: 'student',
  INSTRUCTOR: 'instructor',
  ADMINISTRATIVE_STAFF: 'administrative_staff',
  REQUEST_COORDINATOR: 'request_coordinator',
  SERVICE_TECHNICIAN: 'service_technician',
  SERVICE_SUPERVISOR: 'service_supervisor',
  SYSTEM_ADMINISTRATOR: 'system_administrator',
  UNIVERSITY_MANAGEMENT: 'university_management',
});

export const ROLE_LABELS = Object.freeze({
  student: 'Student',
  instructor: 'Instructor / Academic Staff',
  administrative_staff: 'Administrative Staff',
  request_coordinator: 'Request Coordinator',
  service_technician: 'Service Technician',
  service_supervisor: 'Service Supervisor',
  system_administrator: 'System Administrator',
  university_management: 'University Management',
});

export const REQUESTER_ROLES = Object.freeze([
  ROLES.STUDENT,
  ROLES.INSTRUCTOR,
  ROLES.ADMINISTRATIVE_STAFF,
]);

export const OVERSIGHT_ROLES = Object.freeze([
  ROLES.REQUEST_COORDINATOR,
  ROLES.SERVICE_SUPERVISOR,
  ROLES.SYSTEM_ADMINISTRATOR,
]);

export const REQUEST_VIEW_ROLES = Object.freeze([
  ...REQUESTER_ROLES,
  ROLES.REQUEST_COORDINATOR,
  ROLES.SERVICE_TECHNICIAN,
  ROLES.SERVICE_SUPERVISOR,
  ROLES.SYSTEM_ADMINISTRATOR,
]);

export const REPORT_ROLES = Object.freeze([
  ROLES.REQUEST_COORDINATOR,
  ROLES.SERVICE_SUPERVISOR,
  ROLES.SYSTEM_ADMINISTRATOR,
  ROLES.UNIVERSITY_MANAGEMENT,
]);

export const NOTICE_MANAGER_ROLES = Object.freeze([
  ROLES.SERVICE_SUPERVISOR,
  ROLES.SYSTEM_ADMINISTRATOR,
]);

export const STATUS_LABELS = Object.freeze({
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  AWAITING_INFORMATION: 'Awaiting Information',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REOPENED: 'Reopened',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
});

export const STATUS_ORDER = Object.freeze([
  'SUBMITTED',
  'UNDER_REVIEW',
  'AWAITING_INFORMATION',
  'ASSIGNED',
  'IN_PROGRESS',
  'ESCALATED',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
  'REJECTED',
  'CANCELLED',
]);

export const STATUS_TONES = Object.freeze({
  SUBMITTED: 'sky',
  UNDER_REVIEW: 'amber',
  AWAITING_INFORMATION: 'orange',
  ASSIGNED: 'indigo',
  IN_PROGRESS: 'blue',
  ESCALATED: 'red',
  RESOLVED: 'emerald',
  CLOSED: 'slate',
  REOPENED: 'violet',
  REJECTED: 'rose',
  CANCELLED: 'slate',
});

export const ACTIVE_STATUSES = Object.freeze([
  'SUBMITTED',
  'UNDER_REVIEW',
  'AWAITING_INFORMATION',
  'ASSIGNED',
  'IN_PROGRESS',
  'ESCALATED',
  'REOPENED',
]);

export const PRIORITIES = Object.freeze(['low', 'medium', 'high']);

export const PRIORITY_LABELS = Object.freeze({
  low: 'Low',
  medium: 'Medium',
  high: 'High',
});

export const PRIORITY_TONES = Object.freeze({
  low: 'slate',
  medium: 'amber',
  high: 'red',
});

// Non-request entity states (accounts, teams, categories, locations, notices,
// assignments). Kept separate from the request-status catalogue above.
export const ENTITY_STATUS_LABELS = Object.freeze({
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  SUSPENDED: 'Suspended',
  PUBLISHED: 'Published',
  DRAFT: 'Draft',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
});

export const ENTITY_STATUS_TONES = Object.freeze({
  ACTIVE: 'green',
  INACTIVE: 'slate',
  SUSPENDED: 'red',
  PUBLISHED: 'green',
  DRAFT: 'slate',
  COMPLETED: 'green',
  EXPIRED: 'amber',
});

export const PROGRESS_LABELS = Object.freeze({
  IN_PROGRESS: 'In Progress',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
});

export const MESSAGE_TYPE_LABELS = Object.freeze({
  CLARIFICATION_REQUEST: 'Clarification requested',
  CLARIFICATION_RESPONSE: 'Clarification response',
  SYSTEM_NOTE: 'System note',
});

export const ATTACHMENT_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const ATTACHMENT_ACCEPT =
  '.jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const PORTALS = Object.freeze([
  {
    id: 'student',
    label: 'Student Portal',
    shortLabel: 'Student',
    description: 'Submit and follow your service requests.',
    roles: [ROLES.STUDENT],
  },
  {
    id: 'staff',
    label: 'Staff Portal',
    shortLabel: 'Staff',
    description: 'Academic, administrative and service staff access.',
    roles: [ROLES.INSTRUCTOR, ROLES.ADMINISTRATIVE_STAFF, ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_TECHNICIAN, ROLES.SERVICE_SUPERVISOR, ROLES.UNIVERSITY_MANAGEMENT],
  },
  {
    id: 'admin',
    label: 'Administration',
    shortLabel: 'Admin',
    description: 'System administration and institutional oversight.',
    roles: [ROLES.SYSTEM_ADMINISTRATOR],
  },
]);

export const PORTAL_INFO = Object.freeze({
  requester: {
    label: 'Requester Portal',
    subtitle: 'Submit and track campus service requests',
  },
  coordinator: {
    label: 'Coordinator Portal',
    subtitle: 'Review, assign and monitor campus service work',
  },
  technician: {
    label: 'Technician Portal',
    subtitle: 'Carry out assigned work and record field progress',
  },
  supervisor: {
    label: 'Supervisor Portal',
    subtitle: 'Verify completion and monitor service performance',
  },
  admin: {
    label: 'Administration Portal',
    subtitle: 'Manage accounts, service catalogues and system governance',
  },
  management: {
    label: 'Institutional Insight',
    subtitle: 'Read-only overview of campus service performance',
  },
});

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || 'Unknown role';
}

export function portalInfoForRole(role) {
  if (REQUESTER_ROLES.includes(role)) return PORTAL_INFO.requester;
  if (role === ROLES.REQUEST_COORDINATOR) return PORTAL_INFO.coordinator;
  if (role === ROLES.SERVICE_TECHNICIAN) return PORTAL_INFO.technician;
  if (role === ROLES.SERVICE_SUPERVISOR) return PORTAL_INFO.supervisor;
  if (role === ROLES.SYSTEM_ADMINISTRATOR) return PORTAL_INFO.admin;
  if (role === ROLES.UNIVERSITY_MANAGEMENT) return PORTAL_INFO.management;
  return PORTAL_INFO.requester;
}

export function statusLabel(status) {
  return STATUS_LABELS[status] || status || 'Unknown';
}

export function priorityLabel(priority) {
  return PRIORITY_LABELS[priority] || priority || '—';
}

export function displayStatusLabel(value) {
  if (!value) return 'Unknown';
  const key = String(value);
  return (
    STATUS_LABELS[key] ||
    PRIORITY_LABELS[key.toLowerCase()] ||
    ENTITY_STATUS_LABELS[key] ||
    humanize(key)
  );
}

export function displayStatusTone(value) {
  if (!value) return 'slate';
  const key = String(value);
  return (
    STATUS_TONES[key] ||
    PRIORITY_TONES[key.toLowerCase()] ||
    ENTITY_STATUS_TONES[key] ||
    'slate'
  );
}

export function messageTypeLabel(messageType) {
  return MESSAGE_TYPE_LABELS[messageType] || messageType || 'Message';
}

export function isRequesterRole(role) {
  return REQUESTER_ROLES.includes(role);
}

export function isOversightRole(role) {
  return OVERSIGHT_ROLES.includes(role);
}

export function canManageNotices(role) {
  return NOTICE_MANAGER_ROLES.includes(role);
}

export function portalForRole(role) {
  const portal = PORTALS.find((item) => item.roles.includes(role));
  return portal ? portal.id : 'staff';
}

export function humanize(value) {
  if (!value) return '';
  return String(value)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
