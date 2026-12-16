import { z } from "zod";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(DEFAULT_PAGE),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export function toPagination(query: PaginationQuery): { page: number; pageSize: number; skip: number; take: number } {
  const skip = (query.page - 1) * query.pageSize;
  return { page: query.page, pageSize: query.pageSize, skip, take: query.pageSize };
}
