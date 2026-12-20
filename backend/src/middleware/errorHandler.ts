import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { env } from "../config/env";
import { ApiError } from "../utils/apiError";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  // Body-parser failures: malformed JSON (400) and oversized payloads (413).
  if (error && typeof error === "object" && "type" in error) {
    const bodyError = error as { type?: string; status?: number };
    if (bodyError.type === "entity.too.large" || bodyError.status === 413) {
      res.status(413).json({
        success: false,
        error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" },
      });
      return;
    }
    if (bodyError.type === "entity.parse.failed") {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_JSON", message: "Request body is not valid JSON" },
      });
      return;
    }
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: { fieldErrors: error.flatten().fieldErrors },
      },
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // Structured, non-sensitive diagnostics (no query values or credentials).
    const meta = error.meta as Record<string, unknown> | undefined;
    const target = Array.isArray(meta?.target)
      ? meta.target.join(",")
      : (meta?.target ?? meta?.field_name ?? meta?.constraint ?? "");
    console.error(
      `[prisma] code=${error.code} route=${_req.method} ${_req.originalUrl.split("?")[0]} target=${String(target).slice(0, 120)}`,
    );
    const statusCode = error.code === "P2002" ? 409 : error.code === "P2025" ? 404 : 500;
    const code = error.code === "P2002" ? "CONFLICT" : error.code === "P2025" ? "NOT_FOUND" : "DATABASE_ERROR";
    const message =
      error.code === "P2002"
        ? "A record with the same unique value already exists"
        : error.code === "P2025"
          ? "The requested record was not found"
          : "A database error occurred";
    res.status(statusCode).json({ success: false, error: { code, message } });
    return;
  }

  // Log only the message/stack; never log request bodies, credentials, or tokens.
  console.error("[error]", error instanceof Error ? error.message : "Unknown error");
  if (env.nodeEnv !== "production" && error instanceof Error && error.stack) {
    console.error(error.stack);
  }

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: env.nodeEnv === "production" ? "An unexpected error occurred" : (error instanceof Error ? error.message : "An unexpected error occurred"),
    },
  });
};
