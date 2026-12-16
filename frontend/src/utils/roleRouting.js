/**
 * Single source of truth for the unified INU CampServe sign-in experience.
 *
 * These helpers are pure so that role routing, refresh restoration and route
 * guards can be tested for all eight roles without a backend or a browser.
 * They never grant access on their own: the backend remains authoritative.
 */

export const SUPPORTED_ROLES = Object.freeze([
  'STUDENT',
  'INSTRUCTOR',
  'ADMIN_STAFF',
  'COORDINATOR',
  'TECHNICIAN',
  'SUPERVISOR',
  'MANAGEMENT',
  'SYSTEM_ADMIN',
]);

export const ROLE_LABELS = Object.freeze({
  STUDENT: 'Student',
  INSTRUCTOR: 'Instructor / Academic Staff',
  ADMIN_STAFF: 'Administrative Staff',
  COORDINATOR: 'Service Desk Coordinator',
  TECHNICIAN: 'Service Technician',
  SUPERVISOR: 'Service Supervisor',
  MANAGEMENT: 'University Management',
  SYSTEM_ADMIN: 'System Administrator',
});

/** The workspace each role is dispatched to by WorkspacePage. */
export const ROLE_WORKSPACE_LABELS = Object.freeze({
  STUDENT: 'Requester workspace',
  INSTRUCTOR: 'Requester workspace',
  ADMIN_STAFF: 'Requester workspace',
  COORDINATOR: 'Coordination workspace',
  TECHNICIAN: 'Technician workspace',
  SUPERVISOR: 'Supervisor workspace',
  MANAGEMENT: 'Management workspace',
  SYSTEM_ADMIN: 'System administration workspace',
});

const ADMIN_WORKSPACE_PREFIXES = Object.freeze([
  '/workspace/users',
  '/workspace/requests',
  '/workspace/categories',
  '/workspace/teams',
  '/workspace/locations',
  '/workspace/announcements',
  '/workspace/notifications',
  '/workspace/reports',
  '/workspace/audit-logs',
  '/workspace/settings',
]);

export function isSupportedRole(role) {
  return typeof role === 'string' && SUPPORTED_ROLES.includes(role);
}

export function roleLabelFor(role) {
  return ROLE_LABELS[role] || 'Unknown role';
}

export function workspaceLabelFor(role) {
  return ROLE_WORKSPACE_LABELS[role] || 'Workspace';
}

const REQUESTER_ROLE_COPY = Object.freeze({
  STUDENT: {
    layoutEyebrow: 'Requester workspace',
    layoutTitle: 'My campus services',
    layoutSubtitle: 'Student campus services',
    bannerEyebrow: 'Student services',
    bannerDescription:
      'Submit campus service requests and follow their status, clarifications, and resolutions from one workspace.',
    createDescription: 'Submit a dormitory, classroom, or facility issue',
    requestsDescription: 'Latest service requests from your student account',
  },
  INSTRUCTOR: {
    layoutEyebrow: 'Instructor workspace',
    layoutTitle: 'Academic & campus services',
    layoutSubtitle: 'Instructor / Academic Staff',
    bannerEyebrow: 'Instructor services',
    bannerDescription:
      'Report classroom, laboratory, ICT, and academic facility issues and track service resolutions from one workspace.',
    createDescription: 'Report a classroom, lab, or academic facility issue',
    requestsDescription: 'Latest academic and campus service requests from your account',
  },
  ADMIN_STAFF: {
    layoutEyebrow: 'Administrative staff workspace',
    layoutTitle: 'Office & campus services',
    layoutSubtitle: 'Administrative Staff',
    bannerEyebrow: 'Administrative staff services',
    bannerDescription:
      'Submit office facility, utility, network, and workplace service requests and monitor resolutions from one workspace.',
    createDescription: 'Report an office, utility, or workplace service issue',
    requestsDescription: 'Latest office and campus service requests from your account',
  },
});

/** Role-tailored workspace copy for requester roles sharing StudentWorkspace. */
export function getRequesterRoleCopy(role) {
  return REQUESTER_ROLE_COPY[role] ?? REQUESTER_ROLE_COPY.STUDENT;
}

/** Extracts unique supported role codes from a backend user profile. */
export function roleCodesFromUser(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const codes = roles
    .map((entry) => (typeof entry === 'string' ? entry : entry?.code))
    .filter(isSupportedRole);
  return [...new Set(codes)];
}

export function getDefaultRole(user) {
  return roleCodesFromUser(user)[0] ?? null;
}

/**
 * Resolves the workspace role after a refresh. A saved role is honoured only
 * if the backend profile still assigns it; otherwise the first assigned role
 * is used. This prevents a stale/tampered saved role from opening another
 * role's dashboard.
 */
export function resolveActiveRole(user, savedRole) {
  const roles = roleCodesFromUser(user);
  if (savedRole && roles.includes(savedRole)) return savedRole;
  return roles[0] ?? null;
}

/**
 * Resolves the safe workspace dashboard destination for the authenticated user
 * and currently active role.
 */
export function getWorkspacePath(user, activeRole) {
  const roles = roleCodesFromUser(user);
  if (roles.length === 0) return '/unauthorized';
  if (roles.length > 1 && !activeRole) return '/choose-role';
  return resolveActiveRole(user, activeRole) ? '/workspace' : '/unauthorized';
}

export function normalizeRequestedPath(requested) {
  const pathname = typeof requested === 'string' ? requested : requested?.pathname;
  if (!pathname || !pathname.startsWith('/') || pathname.startsWith('//')) return null;
  if (pathname === '/login' || pathname.startsWith('/login?')) return null;
  return pathname;
}

export function isAdminWorkspacePath(pathname) {
  return ADMIN_WORKSPACE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function canRoleAccessPath(role, requested) {
  if (!isSupportedRole(role)) return false;
  const pathname = normalizeRequestedPath(requested);
  if (!pathname) return false;

  if (pathname === '/workspace') return true;
  if (pathname.startsWith('/workspace')) {
    return role === 'SYSTEM_ADMIN' && isAdminWorkspacePath(pathname);
  }
  // There is no /admin route in this application; administrative pages live
  // under /workspace/* and are handled above. Do not redirect to a 404 path.
  if (
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    pathname === '/notifications' ||
    pathname.startsWith('/notifications/')
  ) {
    return true;
  }
  if (pathname === '/choose-role' || pathname === '/unauthorized') return true;
  return false;
}

/**
 * Post-login destination. Multi-role accounts go to the existing workspace
 * chooser (a workspace preference, never an authentication credential).
 */
export function resolvePostLoginPath(user, requested) {
  const roles = roleCodesFromUser(user);
  if (roles.length === 0) return '/unauthorized';

  const requestedPath = normalizeRequestedPath(requested);
  if (roles.length === 1) {
    const role = roles[0];
    if (requestedPath && canRoleAccessPath(role, requestedPath)) return requestedPath;
    return '/workspace';
  }
  return '/choose-role';
}

/** Shared guard decision used by RoleProtectedRoute. */
export function canAccessRoles(user, allowedRoles, activeRole) {
  const roles = roleCodesFromUser(user);
  if (roles.length === 0) return false;
  if (!roles.some((role) => allowedRoles.includes(role))) return false;
  if (activeRole && !allowedRoles.includes(activeRole)) return false;
  return true;
}
