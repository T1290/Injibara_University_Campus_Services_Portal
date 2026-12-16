import type { Request, Response } from "express";
import * as assignmentService from "../services/assignment.service";
import { requestMeta } from "../utils/requestMeta";
import { sendSuccess } from "../utils/response";
import type { AssignmentListQuery } from "../validators/assignment.validator";

function subject(req: Request) {
  return { userId: req.auth!.userId, roles: req.auth!.roles };
}

export async function assign(req: Request, res: Response) {
  const requestId = req.params.requestId ?? req.body.requestId;
  const assignment = await assignmentService.assignRequest(
    subject(req),
    requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { assignment }, 201);
}

export async function reassign(req: Request, res: Response) {
  const assignment = await assignmentService.reassignRequest(
    subject(req),
    req.params.requestId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { assignment });
}

export async function reassignById(req: Request, res: Response) {
  const assignment = await assignmentService.reassignByAssignmentId(
    subject(req),
    req.params.assignmentId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { assignment });
}

export async function list(req: Request, res: Response) {
  const data = await assignmentService.listAssignments(
    subject(req),
    req.query as unknown as AssignmentListQuery,
  );
  sendSuccess(res, data);
}

export async function my(req: Request, res: Response) {
  const { items, pagination } = await assignmentService.getMyAssignments(
    subject(req),
    req.query as unknown as AssignmentListQuery,
  );
  // Matches the unified frontend contract: res.data.data.assignments.
  sendSuccess(res, { assignments: items, pagination });
}

export async function detail(req: Request, res: Response) {
  const assignment = await assignmentService.getAssignment(subject(req), req.params.assignmentId);
  sendSuccess(res, { assignment });
}

export async function history(req: Request, res: Response) {
  const history = await assignmentService.getAssignmentHistory(
    subject(req),
    req.params.assignmentId,
  );
  sendSuccess(res, { history });
}

export async function accept(req: Request, res: Response) {
  const assignment = await assignmentService.acceptAssignment(
    subject(req),
    req.params.assignmentId,
    requestMeta(req),
  );
  sendSuccess(res, { assignment });
}

export async function decline(req: Request, res: Response) {
  const assignment = await assignmentService.declineAssignment(
    subject(req),
    req.params.assignmentId,
    req.body,
    requestMeta(req),
  );
  sendSuccess(res, { assignment });
}

export async function requestAssignments(req: Request, res: Response) {
  const assignments = await assignmentService.listRequestAssignments(
    subject(req),
    req.params.requestId,
  );
  sendSuccess(res, { assignments });
}
