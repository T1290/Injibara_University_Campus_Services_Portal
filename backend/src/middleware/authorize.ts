import type { RequestHandler } from "express";
import type { RoleCode } from "../constants/roles";
import { ApiError } from "../utils/apiError";

export function authorize(...allowedRoles: RoleCode[]): RequestHandler {
  const allowed = new Set<RoleCode>(allowedRoles);

  return (req, _res, next) => {
    if (!req.auth) {
      next(new ApiError(401, "UNAUTHENTICATED", "Authentication is required"));
      return;
    }

    const permitted = req.auth.roles.some((role) => allowed.has(role));
    if (!permitted) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}
