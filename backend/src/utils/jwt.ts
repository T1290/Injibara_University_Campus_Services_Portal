import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { ApiError } from "./apiError";

export interface AccessTokenPayload {
  sub: string;
  ver: number;
}

const JWT_ISSUER = "inu-campserve";
const JWT_AUDIENCE = "inu-campserve-web";

export function signAccessToken(userId: string, tokenVersion: number): string {
  const options: SignOptions = {
    expiresIn: env.jwtAccessExpiresIn as SignOptions["expiresIn"],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  };

  return jwt.sign({ sub: userId, ver: tokenVersion }, env.jwtAccessSecret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  let payload: string | jwt.JwtPayload;

  try {
    payload = jwt.verify(token, env.jwtAccessSecret, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
  } catch {
    throw new ApiError(401, "INVALID_TOKEN", "Invalid or expired authentication token");
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof (payload as jwt.JwtPayload).ver !== "number"
  ) {
    throw new ApiError(401, "INVALID_TOKEN", "Invalid authentication token");
  }

  return { sub: payload.sub, ver: (payload as jwt.JwtPayload).ver as number };
}
