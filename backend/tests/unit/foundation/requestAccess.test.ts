import { describe, expect, it } from "vitest";
import type { RoleCode } from "../../../src/constants/roles";
import {
  canAssignRequest,
  canCloseRequest,
  canCreateRequest,
  canManageCatalog,
  canReadReports,
  canRecordWork,
  canReassignRequest,
  canReopenRequest,
  canResolveRequest,
  canSubmitFeedback,
  canViewRequest,
  getRequestAccessLevel,
  isAssignedTechnician,
  type RequestAccessResource,
  type RequestAccessSubject,
} from "../../../src/policies/requestAccess";

const resource: RequestAccessResource = {
  requesterId: "owner-1",
  currentAssigneeId: "tech-1",
  activeAssignmentAssigneeIds: ["tech-1"],
};

function subject(userId: string, roles: RoleCode[]): RequestAccessSubject {
  return { userId, roles };
}

describe("request access levels", () => {
  it("allows a requester to read only their own request", () => {
    expect(getRequestAccessLevel(subject("owner-1", ["STUDENT"]), resource)).toBe("OWN");
    expect(getRequestAccessLevel(subject("other-1", ["STUDENT"]), resource)).toBe("NONE");
    expect(canViewRequest(subject("owner-1", ["STUDENT"]), resource)).toBe(true);
    expect(canViewRequest(subject("other-1", ["STUDENT"]), resource)).toBe(false);
  });

  it("limits technicians to requests assigned to them", () => {
    expect(getRequestAccessLevel(subject("tech-1", ["TECHNICIAN"]), resource)).toBe("ASSIGNED");
    expect(getRequestAccessLevel(subject("tech-2", ["TECHNICIAN"]), resource)).toBe("NONE");
    expect(canRecordWork(subject("tech-1", ["TECHNICIAN"]), resource)).toBe(true);
    expect(canRecordWork(subject("tech-2", ["TECHNICIAN"]), resource)).toBe(false);
    expect(canResolveRequest(subject("tech-1", ["TECHNICIAN"]), resource)).toBe(true);
  });

  it("recognises active assignment membership as assigned", () => {
    const assignedViaHistory = { requesterId: "owner-1", currentAssigneeId: null, activeAssignmentAssigneeIds: ["tech-1"] };
    expect(isAssignedTechnician(subject("tech-1", ["TECHNICIAN"]), assignedViaHistory)).toBe(true);
  });

  it("grants oversight read to coordinators and supervisors", () => {
    expect(getRequestAccessLevel(subject("coord-1", ["COORDINATOR"]), resource)).toBe("OVERSIGHT");
    expect(getRequestAccessLevel(subject("sup-1", ["SUPERVISOR"]), resource)).toBe("OVERSIGHT");
    expect(canAssignRequest(subject("coord-1", ["COORDINATOR"]))).toBe(true);
    expect(canReassignRequest(subject("coord-1", ["COORDINATOR"]), resource)).toBe(true);
    expect(canRecordWork(subject("coord-1", ["COORDINATOR"]), resource)).toBe(false);
  });

  it("grants supervisors closure but not assignment", () => {
    expect(canCloseRequest(subject("sup-1", ["SUPERVISOR"]))).toBe(true);
    expect(canReopenRequest(subject("sup-1", ["SUPERVISOR"]))).toBe(true);
    expect(canAssignRequest(subject("sup-1", ["SUPERVISOR"]))).toBe(false);
  });

  it("gives SYSTEM_ADMIN administrative visibility without operational actions", () => {
    const admin = subject("admin-1", ["SYSTEM_ADMIN"]);
    expect(getRequestAccessLevel(admin, resource)).toBe("ADMIN");
    expect(canViewRequest(admin, resource)).toBe(true);
    expect(canAssignRequest(admin)).toBe(false);
    expect(canRecordWork(admin, resource)).toBe(false);
    expect(canCloseRequest(admin)).toBe(false);
    expect(canManageCatalog(admin)).toBe(true);
  });

  it("denies request-level access to management", () => {
    const management = subject("mgmt-1", ["MANAGEMENT"]);
    expect(getRequestAccessLevel(management, resource)).toBe("NONE");
    expect(canViewRequest(management, resource)).toBe(false);
    expect(canReadReports(management)).toBe(true);
  });

  it("allows request creation only for requester roles", () => {
    expect(canCreateRequest(subject("s", ["STUDENT"]))).toBe(true);
    expect(canCreateRequest(subject("i", ["INSTRUCTOR"]))).toBe(true);
    expect(canCreateRequest(subject("a", ["ADMIN_STAFF"]))).toBe(true);
    expect(canCreateRequest(subject("t", ["TECHNICIAN"]))).toBe(false);
    expect(canCreateRequest(subject("c", ["COORDINATOR"]))).toBe(false);
    expect(canCreateRequest(subject("m", ["MANAGEMENT"]))).toBe(false);
  });

  it("allows feedback only from the owning requester", () => {
    expect(canSubmitFeedback(subject("owner-1", ["STUDENT"]), resource)).toBe(true);
    expect(canSubmitFeedback(subject("other-1", ["STUDENT"]), resource)).toBe(false);
    expect(canSubmitFeedback(subject("tech-1", ["TECHNICIAN"]), resource)).toBe(false);
  });
});
