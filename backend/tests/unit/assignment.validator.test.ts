import { describe, expect, it } from "vitest";
import {
  assignRequestByIdSchema,
  assignRequestSchema,
  assignmentListQuerySchema,
  declineAssignmentSchema,
  reassignRequestSchema,
} from "../../src/validators/assignment.validator";

const teamId = "11111111-1111-4111-8111-111111111111";
const technicianId = "22222222-2222-4222-8222-222222222222";
const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("assignment validators", () => {
  it("accepts a valid assignment payload and optional note", () => {
    expect(assignRequestSchema.safeParse({ serviceTeamId: teamId, assignedToUserId: technicianId }).success).toBe(true);
    expect(
      assignRequestSchema.safeParse({
        serviceTeamId: teamId,
        assignedToUserId: technicianId,
        assignmentNote: "Inspect the leak",
      }).success,
    ).toBe(true);
  });

  it("rejects missing or invalid identifiers", () => {
    expect(assignRequestSchema.safeParse({}).success).toBe(false);
    expect(
      assignRequestSchema.safeParse({ serviceTeamId: "bad", assignedToUserId: technicianId }).success,
    ).toBe(false);
    expect(
      assignRequestSchema.safeParse({ serviceTeamId: teamId, assignedToUserId: "bad" }).success,
    ).toBe(false);
  });

  it("requires a request id for the assignment-centric endpoint", () => {
    expect(
      assignRequestByIdSchema.safeParse({
        requestId,
        serviceTeamId: teamId,
        assignedToUserId: technicianId,
      }).success,
    ).toBe(true);
    expect(assignRequestByIdSchema.safeParse({ serviceTeamId: teamId, assignedToUserId: technicianId }).success).toBe(false);
  });

  it("requires a meaningful reassignment reason", () => {
    const base = { serviceTeamId: teamId, assignedToUserId: technicianId };
    expect(reassignRequestSchema.safeParse(base).success).toBe(false);
    expect(reassignRequestSchema.safeParse({ ...base, reason: "no" }).success).toBe(false);
    expect(reassignRequestSchema.safeParse({ ...base, reason: "Technician unavailable" }).success).toBe(true);
  });

  it("requires a meaningful decline reason", () => {
    expect(declineAssignmentSchema.safeParse({}).success).toBe(false);
    expect(declineAssignmentSchema.safeParse({ reason: "no" }).success).toBe(false);
    expect(declineAssignmentSchema.safeParse({ reason: "Outside my trade" }).success).toBe(true);
  });

  it("validates assignment list filters", () => {
    expect(assignmentListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(
      assignmentListQuerySchema.parse({
        status: "ACTIVE",
        teamId,
        requestId,
        technicianId,
        q: "INU",
      }).status,
    ).toBe("ACTIVE");
    expect(assignmentListQuerySchema.safeParse({ status: "UNKNOWN" }).success).toBe(false);
    expect(assignmentListQuerySchema.safeParse({ technicianId: "bad" }).success).toBe(false);
    expect(assignmentListQuerySchema.safeParse({ pageSize: "101" }).success).toBe(false);
  });
});
