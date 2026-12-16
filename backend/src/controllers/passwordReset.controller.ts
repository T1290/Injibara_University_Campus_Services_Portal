import type { Request, Response } from "express";
import { completePasswordReset } from "../services/passwordReset.service";
import { requestMeta } from "../utils/requestMeta";

export async function completeReset(req: Request, res: Response) {
  const result = await completePasswordReset({ ...req.body, ...requestMeta(req) });
  res.status(200).json({ success: true, data: result });
}
