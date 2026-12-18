import type { RequestHandler } from "express";
import { prisma } from "../config/db";
import { env } from "../config/env";
import { ApiError } from "../utils/apiError";
import { asyncHandler } from "../utils/asyncHandler";
import { verifyAccessToken } from "../utils/jwt";
import type { RoleCode } from "../constants/roles";

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required");
  }

  const payload = verifyAccessToken(token);

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: {
      roles: {
        where: { isActive: true },
        include: { role: true },
      },
    },
  });

  if (!user) {
    throw new ApiError(401, "INVALID_TOKEN", "Authentication token is no longer valid");
  }

  if (user.status !== "ACTIVE") {
    throw new ApiError(403, "ACCOUNT_INACTIVE", "This account is not active");
  }

  if (user.tokenVersion !== payload.ver) {
    throw new ApiError(401, "TOKEN_REVOKED", "This session has been revoked");
  }

  req.auth = {
    userId: user.id,
    email: user.email,
    roles: user.roles.map((entry) => entry.role.code as RoleCode),
    tokenVersion: user.tokenVersion,
    mustChangePassword: user.mustChangePassword,
  };

  // Until the temporary credential is replaced, only the endpoints needed to
  // finish that step (and inspect/end the session) are reachable.
  if (user.mustChangePassword) {
    const allowed = new Set([
      `${env.apiPrefix}/auth/me`,
      `${env.apiPrefix}/auth/logout`,
      `${env.apiPrefix}/auth/first-login/change-password`,
    ]);
    const path = req.originalUrl.split("?")[0];
    if (!allowed.has(path)) {
      throw new ApiError(
        403,
        "PASSWORD_CHANGE_REQUIRED",
        "Set a new password before using the rest of the application.",
      );
    }
  }

  next();
});
