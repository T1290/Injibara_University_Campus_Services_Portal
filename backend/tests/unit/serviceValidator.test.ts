import { describe, expect, it } from "vitest";
import {
  serviceCreateSchema,
  serviceUpdateSchema,
} from "../../src/validators/catalog.validator";

const categoryId = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("service validators", () => {
  it("accepts a valid service payload", () => {
    const result = serviceCreateSchema.safeParse({
      categoryId,
      name:  "Lighting and power sockets",
      description: "Faulty lights and outlets",
      sortOrder: 1,
      isActive: true,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a non-UUID category", () => {
    const result = serviceCreateSchema.safeParse({ categoryId: "electrical", name: "Lighting" });
    expect(result.success).toBe(false);
  });

  it("rejects a too-short service name", () => {
    const result = serviceCreateSchema.safeParse({ categoryId, name: "L" });
    expect(result.success).toBe(false);
  });

  it("requires at least one field on update", () => {
    expect(serviceUpdateSchema.safeParse({}).success).toBe(false);
    expect(serviceUpdateSchema.safeParse({ isActive: false }).success).toBe(true);
  });
});
