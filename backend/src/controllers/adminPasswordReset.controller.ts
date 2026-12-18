import type { Request, Response } from "express";
import { issueAdminResetLink } from "../services/passwordReset.service";
import {
  getRecoveryRequest,
  listRecoveryRequests,
  updateRecoveryRequest,
} from "../services/passwordRecovery.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";
import type { RecoveryListQuery } from "../validators/recovery.validator";

export async function issueResetLink(req: Request, res: Response) {
  const result = await issueAdminResetLink(
    req.auth!.userId,
    req.params.userId,
    requestMeta(req),
  );
  sendSuccess(res, result, 201);
}

export async function listRecovery(req: Request, res: Response) {
  const data = await listRecoveryRequests(req.query as unknown as RecoveryListQuery);
  sendSuccess(res, data);
}

export async function getRecovery(req: Request, res: Response) {
  const data = await getRecoveryRequest(req.params.requestId);
  sendSuccess(res, data);
}

export async function updateRecovery(req: Request, res: Response) {
  const data = await updateRecoveryRequest(
    req.auth!.userId,
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, data);
}
