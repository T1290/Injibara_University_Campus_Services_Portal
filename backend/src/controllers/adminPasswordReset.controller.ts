import type { Request, Response } from "express";
import { invalidateResetCode, issueResetCode } from "../services/passwordReset.service";
import { requestMeta } from "../utils/requestMeta";

export async function issueReset(req: Request, res: Response) {
  const result = await issueResetCode(req.auth!.userId, req.params.userId, requestMeta(req));
  res.status(201).json({ success: true, data: result });
}

export async function invalidateReset(req: Request, res: Response) {
  const result = await invalidateResetCode(
    req.auth!.userId,
    req.params.resetCodeId,
    req.body.reason,
    requestMeta(req),
  );
  res.status(200).json({ success: true, data: result });
}
