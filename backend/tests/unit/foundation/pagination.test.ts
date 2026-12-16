import { describe, expect, it } from "vitest";
import { buildPaginatedData, buildPaginationMeta } from "../../../src/utils/response";
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  paginationQuerySchema,
  toPagination,
} from "../../../src/validators/pagination.validator";

describe("pagination query validation", () => {
  it("applies defaults", () => {
    expect(paginationQuerySchema.parse({})).toEqual({
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it("coerces string query values", () => {
    expect(paginationQuerySchema.parse({ page: "2", pageSize: "50" })).toEqual({
      page: 2,
      pageSize: 50,
    });
  });

  it("rejects invalid values and enforces the maximum page size", () => {
    expect(paginationQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ page: "-1" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ pageSize: "0" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ pageSize: "abc" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ pageSize: String(MAX_PAGE_SIZE) }).success).toBe(true);
    expect(paginationQuerySchema.safeParse({ pageSize: String(MAX_PAGE_SIZE + 1) }).success).toBe(false);
  });

  it("computes database skip/take", () => {
    expect(toPagination({ page: 3, pageSize: 10 })).toEqual({
      page: 3,
      pageSize: 10,
      skip: 20,
      take: 10,
    });
  });
});

describe("pagination metadata", () => {
  it("computes total pages", () => {
    expect(buildPaginationMeta(2, 10, 35)).toEqual({
      page: 2,
      pageSize: 10,
      total: 35,
      totalPages: 4,
    });
  });

  it("handles an empty result set", () => {
    expect(buildPaginationMeta(1, 20, 0)).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    });
  });

  it("falls back safely for invalid input", () => {
    expect(buildPaginationMeta(-3, 0, -10)).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    });
  });

  it("builds the list envelope expected by the frontend", () => {
    const data = buildPaginatedData([{ id: "a" }], 1, 20, 1);
    expect(data.items).toHaveLength(1);
    expect(data.pagination).toEqual({ page: 1, pageSize: 20, total: 1, totalPages: 1 });
  });
});
