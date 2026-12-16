import type { RequestHandler } from "express";
import {
  hasAllPermissions,
  hasAnyPermission,
  type Permission,
} from "../constants/permissions";
import { ApiError } from "../utils/apiError";

/**
 * Requires every listed permission. Complements authorize(...roles), which is
 * retained for the existing role-only admin routes.
 */
export function authorizePermission(...required: Permission[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new ApiError(401, "UNAUTHENTICATED", "Authentication is required"));
      return;
    }

    if (!hasAllPermissions(req.auth.roles, required)) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

/** Requires at least one of the listed permissions. */
export function authorizeAnyPermission(...allowed: Permission[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new ApiError(401, "UNAUTHENTICATED", "Authentication is required"));
      return;
    }

    if (!hasAnyPermission(req.auth.roles, allowed)) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}
