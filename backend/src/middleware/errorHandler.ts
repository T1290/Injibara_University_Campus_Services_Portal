import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { env } from "../config/env";
import { ApiError } from "../utils/apiError";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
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
