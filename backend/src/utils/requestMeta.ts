import type { Request } from "express";
import type { RequestMeta } from "../services/auth.service";

export function requestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get("user-agent") ?? null,
  };
}
