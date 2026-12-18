import type { RoleCode } from "./roles";

/**
 * CampServe ID prefixes per role: INU-<PREFIX>-<YEAR>-<SEQUENCE>.
 * The internal UUID remains the database key; this code is the human-facing one.
 */
export const CAMP_SERVE_ID_PREFIX: Record<RoleCode, string> = {
  SYSTEM_ADMIN: "ADM",
  STUDENT: "STD",
  INSTRUCTOR: "INS",
  ADMIN_STAFF: "AST",
  COORDINATOR: "SDC",
  TECHNICIAN: "TEC",
  SUPERVISOR: "SSV",
  MANAGEMENT: "MGT",
};

export function prefixForRole(role: RoleCode): string {
  return CAMP_SERVE_ID_PREFIX[role] ?? "USR";
}

export function formatUserCode(prefix: string, year: number, sequence: number): string {
  return `INU-${prefix}-${year}-${String(sequence).padStart(4, "0")}`;
}

export const USER_CODE_PATTERN = /^INU-[A-Z]{3}-\d{4}-\d{4,}$/;
