import type { Request, Response } from "express";
import { issueAdminResetLink } from "../services/passwordReset.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";

export async function issueResetLink(req: Request, res: Response) {
  const result = await issueAdminResetLink(
    req.auth!.userId,
    req.params.userId,
    requestMeta(req),
  );
  sendSuccess(res, result, 201);
}
