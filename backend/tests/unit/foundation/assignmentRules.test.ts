import { describe, expect, it } from "vitest";
import {
  canAcceptAssignment,
  canDeclineAssignment,
  canReassignAssignment,
  evaluateTechnicianEligibility,
  isAssignmentActive,
  type AssignmentState,
  type TechnicianEligibilityInput,
} from "../../../src/domain/assignmentRules";

const eligibleInput: TechnicianEligibilityInput = {
  technicianExists: true,
  technicianStatus: "ACTIVE",
  hasTechnicianRole: true,
  membershipActive: true,
  membershipTeamId: "team-1",
  requestedTeamId: "team-1",
};

describe("technician eligibility", () => {
  it("accepts an active technician who belongs to the requested team", () => {
    expect(evaluateTechnicianEligibility(eligibleInput)).toEqual({ eligible: true });
  });

  it.each([
    [{ technicianExists: false }, "TECHNICIAN_NOT_FOUND"],
    [{ technicianStatus: "INACTIVE" }, "TECHNICIAN_INACTIVE"],
    [{ hasTechnicianRole: false }, "MISSING_TECHNICIAN_ROLE"],
    [{ membershipActive: false }, "NO_ACTIVE_TEAM_MEMBERSHIP"],
    [{ membershipTeamId: "team-2" }, "TEAM_MISMATCH"],
  ])("rejects %o with %s", (override, code) => {
    const result = evaluateTechnicianEligibility({ ...eligibleInput, ...override });
    expect(result.eligible).toBe(false);
    if (!result.eligible) {
      expect(result.code).toBe(code);
      expect(result.message.length).toBeGreaterThan(0);
    }
  });

  it("reports the most fundamental failure first", () => {
    const result = evaluateTechnicianEligibility({
      ...eligibleInput,
      technicianExists: false,
      technicianStatus: "INACTIVE",
      hasTechnicianRole: false,
    });
    expect(result.eligible).toBe(false);
    if (!result.eligible) expect(result.code).toBe("TECHNICIAN_NOT_FOUND");
  });
});

describe("assignment state rules", () => {
  const activeAssignment: AssignmentState = {
    status: "ACTIVE",
    assignedToUserId: "tech-1",
  };

  it("treats only unaccepted, unfinished, unassigned ACTIVE rows as active", () => {
    expect(isAssignmentActive(activeAssignment)).toBe(true);
    expect(isAssignmentActive({ ...activeAssignment, acceptedAt: new Date() })).toBe(false);
    expect(isAssignmentActive({ ...activeAssignment, completedAt: new Date() })).toBe(false);
    expect(isAssignmentActive({ ...activeAssignment, unassignedAt: new Date() })).toBe(false);
    expect(isAssignmentActive({ ...activeAssignment, status: "COMPLETED" })).toBe(false);
  });

  it("lets only the assigned technician accept", () => {
    expect(canAcceptAssignment({ userId: "tech-1", roles: ["TECHNICIAN"] }, activeAssignment)).toBe(true);
    expect(canAcceptAssignment({ userId: "tech-2", roles: ["TECHNICIAN"] }, activeAssignment)).toBe(false);
    expect(canAcceptAssignment({ userId: "tech-1", roles: ["COORDINATOR"] }, activeAssignment)).toBe(false);
    expect(
      canAcceptAssignment(
        { userId: "tech-1", roles: ["TECHNICIAN"] },
        { ...activeAssignment, acceptedAt: new Date() },
      ),
    ).toBe(false);
  });

  it("allows decline only before acceptance while the request is ASSIGNED", () => {
    const subject = { userId: "tech-1", roles: ["TECHNICIAN"] as const };
    expect(canDeclineAssignment({ ...subject, roles: [...subject.roles] }, activeAssignment, "ASSIGNED")).toBe(true);
    expect(canDeclineAssignment({ ...subject, roles: [...subject.roles] }, activeAssignment, "IN_PROGRESS")).toBe(false);
    expect(
      canDeclineAssignment(
        { ...subject, roles: [...subject.roles] },
        { ...activeAssignment, acceptedAt: new Date() },
        "ASSIGNED",
      ),
    ).toBe(false);
  });

  it("allows reassignment only of an active assignment", () => {
    expect(canReassignAssignment(activeAssignment)).toBe(true);
    expect(canReassignAssignment({ ...activeAssignment, status: "COMPLETED" })).toBe(false);
    expect(canReassignAssignment({ ...activeAssignment, unassignedAt: new Date() })).toBe(false);
  });
});
