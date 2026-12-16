import { describe, expect, it, vi } from "vitest";
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from "../../../src/constants/permissions";
import { ALL_ROLE_CODES } from "../../../src/constants/roles";
import { authorizePermission } from "../../../src/middleware/authorizePermission";
import { ApiError } from "../../../src/utils/apiError";

describe("permission matrix", () => {
  it("defines permissions for all eight roles", () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual([...ALL_ROLE_CODES].sort());
  });

  it("gives requester roles request creation and ownership permissions", () => {
    for (const role of ["STUDENT", "INSTRUCTOR", "ADMIN_STAFF"] as const) {
      expect(hasPermission([role], PERMISSIONS.REQUEST_CREATE)).toBe(true);
      expect(hasPermission([role], PERMISSIONS.REQUEST_READ_OWN)).toBe(true);
      expect(hasPermission([role], PERMISSIONS.FEEDBACK_CREATE)).toBe(true);
      expect(hasPermission([role], PERMISSIONS.REQUEST_CANCEL)).toBe(true);
      expect(hasPermission([role], PERMISSIONS.REQUEST_READ_ALL)).toBe(false);
    }
  });

  it("separates SYSTEM_ADMIN from operational roles", () => {
    const admin = ["SYSTEM_ADMIN"] as const;
    expect(hasPermission(admin, PERMISSIONS.ADMIN_USERS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.ADMIN_REQUESTS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.CATALOG_MANAGE)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.REQUEST_ASSIGN)).toBe(false);
    expect(hasPermission(admin, PERMISSIONS.REQUEST_WORK)).toBe(false);
    expect(hasPermission(admin, PERMISSIONS.REQUEST_CLOSE)).toBe(false);
    expect(hasPermission(admin, PERMISSIONS.REQUEST_READ_ALL)).toBe(false);
  });

  it("defines operational permissions for coordinator, technician and supervisor", () => {
    expect(hasAllPermissions(["COORDINATOR"], [PERMISSIONS.REQUEST_ASSIGN, PERMISSIONS.REQUEST_REVIEW, PERMISSIONS.REQUEST_CLARIFY])).toBe(true);
    expect(hasPermission(["COORDINATOR"], PERMISSIONS.REQUEST_WORK)).toBe(false);

    expect(hasAllPermissions(["TECHNICIAN"], [PERMISSIONS.ASSIGNMENT_RESPOND, PERMISSIONS.REQUEST_WORK, PERMISSIONS.REQUEST_RESOLVE])).toBe(true);
    expect(hasPermission(["TECHNICIAN"], PERMISSIONS.REQUEST_ASSIGN)).toBe(false);

    expect(hasAllPermissions(["SUPERVISOR"], [PERMISSIONS.REQUEST_CLOSE, PERMISSIONS.REQUEST_REOPEN, PERMISSIONS.REQUEST_ESCALATE])).toBe(true);
    expect(hasPermission(["SUPERVISOR"], PERMISSIONS.REQUEST_ASSIGN)).toBe(false);
  });

  it("limits management to reporting and read-only catalogue access", () => {
    expect(hasPermission(["MANAGEMENT"], PERMISSIONS.REPORT_READ)).toBe(true);
    expect(hasPermission(["MANAGEMENT"], PERMISSIONS.REPORT_READ_MANAGEMENT)).toBe(true);
    expect(hasPermission(["MANAGEMENT"], PERMISSIONS.REQUEST_READ_ALL)).toBe(false);
    expect(hasPermission(["MANAGEMENT"], PERMISSIONS.ADMIN_USERS)).toBe(false);
  });

  it("unions permissions for multi-role accounts", () => {
    expect(hasPermission(["TECHNICIAN", "COORDINATOR"], PERMISSIONS.REQUEST_ASSIGN)).toBe(true);
    expect(hasAnyPermission(["STUDENT"], [PERMISSIONS.ADMIN_USERS, PERMISSIONS.REQUEST_CREATE])).toBe(true);
    expect(hasAnyPermission(["STUDENT"], [PERMISSIONS.ADMIN_USERS])).toBe(false);
  });
});

describe("authorizePermission middleware", () => {
  function run(roles: string[] | null, permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS]) {
    const req = { auth: roles ? { roles } : undefined } as never;
    const next = vi.fn();
    authorizePermission(permission)(req, {} as never, next);
    return next;
  }

  it("allows a role holding the permission", () => {
    const next = run(["SYSTEM_ADMIN"], PERMISSIONS.ADMIN_USERS);
    expect(next).toHaveBeenCalledWith();
  });

  it("denies a role without the permission", () => {
    const next = run(["COORDINATOR"], PERMISSIONS.ADMIN_USERS);
    const error = next.mock.calls[0][0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe("FORBIDDEN");
  });

  it("requires authentication", () => {
    const next = run(null, PERMISSIONS.ADMIN_USERS);
    const error = next.mock.calls[0][0] as ApiError;
    expect(error.statusCode).toBe(401);
  });
});
