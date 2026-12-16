import type { Request, Response } from "express";
import * as reportService from "../services/report.service";
import { sendSuccess } from "../utils/response";
import type { ReportDetailQuery, ReportFilters } from "../validators/report.validator";

function filters(req: Request): ReportFilters {
  return req.query as unknown as ReportFilters;
}

export async function overview(req: Request, res: Response) {
  sendSuccess(res, await reportService.getOverview(filters(req)));
}

export async function byStatus(req: Request, res: Response) {
  const { distributions } = await reportService.getOverview(filters(req));
  sendSuccess(res, { byStatus: distributions.byStatus });
}

export async function byCategory(req: Request, res: Response) {
  const { distributions } = await reportService.getOverview(filters(req));
  sendSuccess(res, { byCategory: distributions.byCategory });
}

export async function byLocation(req: Request, res: Response) {
  const { distributions } = await reportService.getOverview(filters(req));
  sendSuccess(res, { byLocation: distributions.byLocation });
}

export async function trends(req: Request, res: Response) {
  const { trends: monthly } = await reportService.getOverview(filters(req));
  sendSuccess(res, { trends: monthly });
}

export async function requests(req: Request, res: Response) {
  sendSuccess(
    res,
    await reportService.getRequestReport(req.query as unknown as ReportDetailQuery),
  );
}

export async function assignments(req: Request, res: Response) {
  sendSuccess(res, await reportService.getAssignmentReport(filters(req)));
}

export async function technicianPerformance(req: Request, res: Response) {
  sendSuccess(res, await reportService.getTechnicianPerformance(filters(req)));
}

export async function resolutionPerformance(req: Request, res: Response) {
  sendSuccess(res, await reportService.getResolutionPerformance(filters(req)));
}

export async function servicePerformance(req: Request, res: Response) {
  sendSuccess(res, await reportService.getServicePerformance(filters(req)));
}

async function sendCsv(req: Request, res: Response) {
  const csv = await reportService.exportRequestsCsv(filters(req));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="inu-campserve-requests-${new Date().toISOString().slice(0, 10)}.csv"`,
  );
  res.status(200).send(csv);
}

export async function exportCsv(req: Request, res: Response) {
  await sendCsv(req, res);
}

export async function adminReport(req: Request, res: Response) {
  sendSuccess(res, await reportService.getAdminReport(filters(req)));
}

export async function adminExport(req: Request, res: Response) {
  await sendCsv(req, res);
}
