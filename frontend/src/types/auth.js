export const ROLE_CODES = Object.freeze([
  'STUDENT',
  'INSTRUCTOR',
  'ADMIN_STAFF',
  'COORDINATOR',
  'TECHNICIAN',
  'SUPERVISOR',
  'SYSTEM_ADMIN',
  'MANAGEMENT',
]);

/** @typedef {typeof ROLE_CODES[number]} RoleCode */

/**
 * @typedef {Object} UserRole
 * @property {RoleCode} code
 * @property {string} name
 */

/**
 * @typedef {Object} AuthUser
 * @property {string} id
 * @property {string | null} universityId
 * @property {string} email
 * @property {string} fullName
 * @property {string | null} phoneNumber
 * @property {string | null} department
 * @property {string} status
 * @property {boolean} mustChangePassword
 * @property {boolean} hasAvatar
 * @property {string | null} avatarUpdatedAt
 * @property {string | null} lastLoginAt
 * @property {string} createdAt
 * @property {UserRole[]} roles
 */

/**
 * @template T
 * @typedef {{ success: boolean, data: T }} ApiEnvelope
 */

/**
 * @typedef {Object} AuthPayload
 * @property {string} token
 * @property {'Bearer'} tokenType
 * @property {string} expiresIn
 * @property {AuthUser} user
 */

/**
 * @param {unknown} value
 * @returns {value is RoleCode}
 */
export function isRoleCode(value) {
  return typeof value === 'string' && ROLE_CODES.includes(/** @type {RoleCode} */ (value));
}