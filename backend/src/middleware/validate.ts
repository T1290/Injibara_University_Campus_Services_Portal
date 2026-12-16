import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { ZodError } from "zod";
import { ApiError } from "../utils/apiError";

function validationFailure(error: ZodError): ApiError {
  return new ApiError(400, "VALIDATION_ERROR", "Request validation failed", {
    fieldErrors: error.flatten().fieldErrors,
  });
}

export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(validationFailure(error));
        return;
      }
      next(error);
    }
  };
}

export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req.query);
      // Express 4 exposes req.query as a writable property.
      req.query = parsed as typeof req.query;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(validationFailure(error));
        return;
      }
      next(error);
    }
  };
}
