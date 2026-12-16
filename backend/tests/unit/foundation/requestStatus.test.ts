import { describe, expect, it } from "vitest";
import { RequestStatus } from "@prisma/client";
import {
  STATUS_TRANSITIONS,
  assertStatusTransition,
  canTransitionStatus,
  isValidStatusTransition,
  requiredPermissionForTransition,
} from "../../../src/domain/requestStatus";
import { PERMISSIONS } from "../../../src/constants/permissions";
import { ApiError } from "../../../src/utils/apiError";

describe("request status transitions", () => {
  it("defines transitions for every status", () => {
    for (const status of Object.values(RequestStatus)) {
      expect(STATUS_TRANSITIONS[status]).toBeDefined();
    }
  });

  it("assigns a required permission to every allowed transition", () => {
    for (const [from, targets] of Object.entries(STATUS_TRANSITIONS)) {
      for (const to of targets) {
        expect(
          requiredPermissionForTransition(from as RequestStatus, to),
          `${from} -> ${to}`,
        ).not.toBeNull();
      }
    }
  });

  it("accepts the approved lifecycle and rejects shortcuts", () => {
    expect(isValidStatusTransition(RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.UNDER_REVIEW, RequestStatus.ASSIGNED)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.IN_PROGRESS, RequestStatus.RESOLVED)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.RESOLVED, RequestStatus.CLOSED)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.CLOSED, RequestStatus.REOPENED)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.SUBMITTED, RequestStatus.CANCELLED)).toBe(true);
    expect(isValidStatusTransition(RequestStatus.UNDER_REVIEW, RequestStatus.CANCELLED)).toBe(true);

    expect(isValidStatusTransition(RequestStatus.SUBMITTED, RequestStatus.CLOSED)).toBe(false);
    expect(isValidStatusTransition(RequestStatus.SUBMITTED, RequestStatus.IN_PROGRESS)).toBe(false);
    expect(isValidStatusTransition(RequestStatus.RESOLVED, RequestStatus.RESOLVED)).toBe(false);
    expect(isValidStatusTransition(RequestStatus.CLOSED, RequestStatus.IN_PROGRESS)).toBe(false);
    expect(isValidStatusTransition(RequestStatus.REJECTED, RequestStatus.CANCELLED)).toBe(false);
    expect(isValidStatusTransition(RequestStatus.CANCELLED, RequestStatus.REOPENED)).toBe(false);
    expect(isValidStatusTransition(RequestStatus.ASSIGNED, RequestStatus.CANCELLED)).toBe(false);
  });

  it("maps transitions to the expected permissions", () => {
    expect(requiredPermissionForTransition(RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW)).toBe(PERMISSIONS.REQUEST_REVIEW);
    expect(requiredPermissionForTransition(RequestStatus.SUBMITTED, RequestStatus.ASSIGNED)).toBe(PERMISSIONS.REQUEST_ASSIGN);
    expect(requiredPermissionForTransition(RequestStatus.SUBMITTED, RequestStatus.CANCELLED)).toBe(PERMISSIONS.REQUEST_CANCEL);
    expect(requiredPermissionForTransition(RequestStatus.UNDER_REVIEW, RequestStatus.CANCELLED)).toBe(PERMISSIONS.REQUEST_CANCEL);
    expect(requiredPermissionForTransition(RequestStatus.UNDER_REVIEW, RequestStatus.ASSIGNED)).toBe(PERMISSIONS.REQUEST_ASSIGN);
    expect(requiredPermissionForTransition(RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS)).toBe(PERMISSIONS.REQUEST_WORK);
    expect(requiredPermissionForTransition(RequestStatus.RESOLVED, RequestStatus.CLOSED)).toBe(PERMISSIONS.REQUEST_CLOSE);
  });

  it("enforces role permissions for transitions", () => {
    expect(canTransitionStatus(["COORDINATOR"], RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW)).toBe(true);
    expect(canTransitionStatus(["TECHNICIAN"], RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW)).toBe(false);
    expect(canTransitionStatus(["TECHNICIAN"], RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS)).toBe(true);
    expect(canTransitionStatus(["TECHNICIAN"], RequestStatus.IN_PROGRESS, RequestStatus.RESOLVED)).toBe(true);
    expect(canTransitionStatus(["SUPERVISOR"], RequestStatus.RESOLVED, RequestStatus.CLOSED)).toBe(true);
    expect(canTransitionStatus(["SUPERVISOR"], RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW)).toBe(false);
    expect(canTransitionStatus(["STUDENT"], RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS)).toBe(false);
    expect(canTransitionStatus(["SYSTEM_ADMIN"], RequestStatus.RESOLVED, RequestStatus.CLOSED)).toBe(false);
    expect(canTransitionStatus(["STUDENT"], RequestStatus.SUBMITTED, RequestStatus.CANCELLED)).toBe(true);
    expect(canTransitionStatus(["COORDINATOR"], RequestStatus.SUBMITTED, RequestStatus.CANCELLED)).toBe(true);
    expect(canTransitionStatus(["TECHNICIAN"], RequestStatus.SUBMITTED, RequestStatus.CANCELLED)).toBe(false);
    expect(canTransitionStatus(["SYSTEM_ADMIN"], RequestStatus.SUBMITTED, RequestStatus.CANCELLED)).toBe(false);
  });
});

describe("assertStatusTransition", () => {
  it("returns the required permission for an allowed transition", () => {
    expect(
      assertStatusTransition(["COORDINATOR"], RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW),
    ).toBe(PERMISSIONS.REQUEST_REVIEW);
  });

  it("throws a 400 error for an invalid transition", () => {
    try {
      assertStatusTransition(["COORDINATOR"], RequestStatus.SUBMITTED, RequestStatus.CLOSED);
      throw new Error("expected an error");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).statusCode).toBe(400);
      expect((error as ApiError).code).toBe("INVALID_STATUS_TRANSITION");
    }
  });

  it("throws a 403 error when the role lacks the required permission", () => {
    try {
      assertStatusTransition(["STUDENT"], RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW);
      throw new Error("expected an error");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).statusCode).toBe(403);
    }
  });
});
