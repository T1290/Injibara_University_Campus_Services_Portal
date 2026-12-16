import { describe, expect, it } from "vitest";
import {
  cancelRequestSchema,
  createRequestSchema,
  listRequestsQuerySchema,
  updateRequestSchema,
} from "../../src/validators/request.validator";

const categoryId = "11111111-1111-4111-8111-111111111111";
const locationId = "22222222-2222-4222-8222-222222222222";

const validCreate = {
  categoryId,
  title: "Water leak in laboratory",
  description: "Water is leaking beneath the laboratory sink and needs inspection.",
  locationText: "Science Block A, Room 204",
};

describe("createRequestSchema", () => {
  it("accepts a minimal valid payload", () => {
    expect(createRequestSchema.parse(validCreate)).toEqual(validCreate);
  });

  it("accepts an optional location and priority", () => {
    const parsed = createRequestSchema.parse({
      ...validCreate,
      campusLocationId: locationId,
      priority: "HIGH",
    });
    expect(parsed.campusLocationId).toBe(locationId);
    expect(parsed.priority).toBe("HIGH");
  });

  it("strips fields the client must not control (mass assignment)", () => {
    const parsed = createRequestSchema.parse({
      ...validCreate,
      id: "33333333-3333-3333-3333-333333333333",
      requesterId: "44444444-4444-4444-4444-444444444444",
      status: "CLOSED",
      referenceNumber: "INU-2026-000001",
      currentAssigneeId: "55555555-5555-5555-5555-555555555555",
    });
    expect(parsed).not.toHaveProperty("id");
    expect(parsed).not.toHaveProperty("requesterId");
    expect(parsed).not.toHaveProperty("status");
    expect(parsed).not.toHaveProperty("referenceNumber");
    expect(parsed).not.toHaveProperty("currentAssigneeId");
  });

  it("rejects invalid identifiers and missing fields", () => {
    expect(createRequestSchema.safeParse({ ...validCreate, categoryId: "not-a-uuid" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, campusLocationId: "not-a-uuid" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, title: "" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, description: "" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, locationText: "" }).success).toBe(false);
  });

  it("enforces field bounds", () => {
    expect(createRequestSchema.safeParse({ ...validCreate, title: "ab" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, title: "t".repeat(201) }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, description: "x".repeat(4001) }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, locationText: "x".repeat(256) }).success).toBe(false);
  });

  it("rejects an invalid priority", () => {
    expect(createRequestSchema.safeParse({ ...validCreate, priority: "URGENT" }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validCreate, priority: "LOW" }).success).toBe(true);
  });
});

describe("updateRequestSchema", () => {
  it("requires at least one updatable field", () => {
    expect(updateRequestSchema.safeParse({}).success).toBe(false);
    expect(updateRequestSchema.safeParse({ reason: "only a reason" }).success).toBe(false);
    expect(updateRequestSchema.safeParse({ note: "only a note" }).success).toBe(false);
    expect(updateRequestSchema.safeParse({ title: "Updated title" }).success).toBe(true);
    expect(updateRequestSchema.safeParse({ status: "UNDER_REVIEW" }).success).toBe(true);
  });

  it("allows clearing the structured location and validates identifiers", () => {
    expect(updateRequestSchema.safeParse({ campusLocationId: null }).success).toBe(true);
    expect(updateRequestSchema.safeParse({ campusLocationId: "bad" }).success).toBe(false);
    expect(updateRequestSchema.safeParse({ categoryId: "bad" }).success).toBe(false);
  });

  it("accepts lifecycle statuses and rejects unknown ones", () => {
    expect(updateRequestSchema.safeParse({ status: "ARCHIVED" }).success).toBe(false);
    expect(updateRequestSchema.safeParse({ status: "CANCELLED" }).success).toBe(true);
    expect(updateRequestSchema.safeParse({ status: "RESOLVED" }).success).toBe(true);
  });
});

describe("cancelRequestSchema", () => {
  it("requires a meaningful reason", () => {
    expect(cancelRequestSchema.safeParse({ reason: "" }).success).toBe(false);
    expect(cancelRequestSchema.safeParse({ reason: "no" }).success).toBe(false);
    expect(cancelRequestSchema.safeParse({ reason: "Reported by mistake" }).success).toBe(true);
  });
});

describe("listRequestsQuerySchema", () => {
  it("applies pagination defaults", () => {
    expect(listRequestsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
  });

  it("accepts supported filters", () => {
    const parsed = listRequestsQuerySchema.parse({
      page: "2",
      pageSize: "50",
      status: "IN_PROGRESS",
      priority: "HIGH",
      categoryId,
      campusLocationId: locationId,
      from: "2026-01-01",
      to: "2026-01-31",
      q: "INU-2026",
      sort: "oldest",
    });
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(50);
    expect(parsed.sort).toBe("oldest");
  });

  it("rejects invalid filters", () => {
    expect(listRequestsQuerySchema.safeParse({ status: "UNKNOWN" }).success).toBe(false);
    expect(listRequestsQuerySchema.safeParse({ priority: "URGENT" }).success).toBe(false);
    expect(listRequestsQuerySchema.safeParse({ categoryId: "bad" }).success).toBe(false);
    expect(listRequestsQuerySchema.safeParse({ from: "not-a-date" }).success).toBe(false);
    expect(listRequestsQuerySchema.safeParse({ pageSize: "101" }).success).toBe(false);
    expect(listRequestsQuerySchema.safeParse({ sort: "random" }).success).toBe(false);
  });
});
