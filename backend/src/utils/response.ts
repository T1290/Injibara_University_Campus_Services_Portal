import type { Response } from "express";

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedData<T> {
  items: T[];
  pagination: PaginationMeta;
}

export function buildPaginationMeta(page: number, pageSize: number, total: number): PaginationMeta {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safePageSize = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : 20;
  const safeTotal = Number.isInteger(total) && total > 0 ? total : 0;

  return {
    page: safePage,
    pageSize: safePageSize,
    total: safeTotal,
    totalPages: Math.ceil(safeTotal / safePageSize),
  };
}

export function buildPaginatedData<T>(
  items: T[],
  page: number,
  pageSize: number,
  total: number,
): PaginatedData<T> {
  return {
    items,
    pagination: buildPaginationMeta(page, pageSize, total),
  };
}

/**
 * Standard successful response envelope: { success: true, data }.
 * Existing authentication controllers already follow this convention.
 */
export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  res.status(statusCode).json({ success: true, data });
}

export function sendMessage(res: Response, message: string, statusCode = 200): void {
  sendSuccess(res, { message }, statusCode);
}
