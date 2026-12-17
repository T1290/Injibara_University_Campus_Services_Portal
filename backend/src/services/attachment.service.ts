import crypto from "node:crypto";
import fs from "node:fs";
import { AuditAction, RequestStatus } from "@prisma/client";
import { canViewRequest } from "../policies/requestAccess";
import { attachmentRepository } from "../repositories/attachment.repository";
import { requestRepository, type RequestAccessContext } from "../repositories/request.repository";
import { recordAudit } from "./audit.service";
import type { RequestMeta } from "./auth.service";
import type { RequestSubject } from "./request.service";
import { ApiError } from "../utils/apiError";
import { removeUploadedFiles, resolveStoredPath } from "../middleware/upload";

const UPLOADABLE_STATUSES: RequestStatus[] = [
  RequestStatus.SUBMITTED,
  RequestStatus.UNDER_REVIEW,
  RequestStatus.AWAITING_INFORMATION,
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
  RequestStatus.ESCALATED,
  RequestStatus.REOPENED,
  RequestStatus.RESOLVED,
];

function toAccessResource(context: RequestAccessContext) {
  return {
    requesterId: context.requesterId,
    currentAssigneeId: context.currentAssigneeId,
    activeAssignmentAssigneeIds: context.assignments
      .map((assignment) => assignment.assignedToUserId)
      .filter((value): value is string => Boolean(value)),
  };
}

function requestNotFound(): ApiError {
  return new ApiError(404, "REQUEST_NOT_FOUND", "Service request was not found");
}

async function sha256File(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

/** Upload is restricted to the requester who owns the request. */
export async function assertCanUpload(subject: RequestSubject, requestId: string) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();

  if (context.requesterId !== subject.userId) {
    throw new ApiError(403, "FORBIDDEN", "Only the requester can add attachments to this request");
  }

  if (!UPLOADABLE_STATUSES.includes(context.status)) {
    throw new ApiError(
      409,
      "REQUEST_NOT_OPEN_FOR_UPLOADS",
      "Attachments cannot be added to a request in its current status",
    );
  }

  return context;
}

export async function storeUploadedAttachments(
  subject: RequestSubject,
  requestId: string,
  files: Express.Multer.File[] | undefined,
  meta: RequestMeta,
) {
  if (!files || files.length === 0) {
    throw new ApiError(400, "FILES_REQUIRED", "Select at least one file to upload");
  }

  try {
    const context = await assertCanUpload(subject, requestId);

    const attachments = await requestRepository.runInTransaction(async (tx) => {
      const created = [];
      for (const file of files) {
        const checksum = await sha256File(file.path);
        created.push(
          await attachmentRepository.create(tx, {
            requestId,
            uploadedByUserId: subject.userId,
            ownerType: "REQUEST_SUBMISSION",
            originalName: file.originalname.slice(0, 255),
            storedName: file.filename,
            storagePath: file.filename,
            mimeType: file.mimetype,
            fileSizeBytes: file.size,
            checksum,
          }),
        );
      }

      await tx.serviceRequest.update({
        where: { id: requestId },
        data: { lastActivityAt: new Date() },
      });

      await recordAudit(tx, {
        actorUserId: subject.userId,
        action: AuditAction.ATTACHMENT_UPLOADED,
        entityType: "ServiceRequest",
        entityId: requestId,
        description: `${files.length} attachment(s) uploaded`,
        newValues: {
          status: context.status,
          files: created.map((entry) => ({
            id: entry.id,
            name: entry.originalName,
            size: entry.fileSizeBytes,
          })),
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return created;
    });

    return { attachments };
  } catch (error) {
    // The database rejected the upload: do not leave the files on disk.
    removeUploadedFiles(files);
    throw error;
  }
}

export async function listRequestAttachments(subject: RequestSubject, requestId: string) {
  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();
  if (!canViewRequest(subject, toAccessResource(context))) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this service request");
  }

  return { attachments: await attachmentRepository.listByRequest(requestId) };
}

export async function getAttachmentForDownload(
  subject: RequestSubject,
  requestId: string,
  attachmentId: string,
) {
  const attachment = await attachmentRepository.findFileById(attachmentId);
  if (!attachment || attachment.requestId !== requestId) {
    throw new ApiError(404, "ATTACHMENT_NOT_FOUND", "Attachment was not found");
  }

  const context = await requestRepository.findAccessContextById(requestId);
  if (!context) throw requestNotFound();
  if (!canViewRequest(subject, toAccessResource(context))) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this service request");
  }

  const absolutePath = resolveStoredPath(attachment.storedName);
  if (!absolutePath || !fs.existsSync(absolutePath)) {
    throw new ApiError(404, "ATTACHMENT_FILE_MISSING", "The stored file is no longer available");
  }

  return { attachment, absolutePath };
}
