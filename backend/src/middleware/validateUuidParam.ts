import type { RequestHandler } from "express";
import { z } from "zod";
import { ApiError } from "../utils/apiError";

export function validateUuidParam(paramName: string): RequestHandler {
  const schema = z.string().uuid();

  return (req, _res, next) => {
    const parsed = schema.safeParse(req.params[paramName]);
    if (!parsed.success) {
      next(new ApiError(400, "VALIDATION_ERROR", `Invalid ${paramName}`));
      return;
    }
    req.params[paramName] = parsed.data;
    next();
  };
}
