import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import type { DbClient } from "../types/database";

export const attachmentSelect = {
  id: true,
  requestId: true,
  ownerType: true,
  originalName: true,
  mimeType: true,
  fileSizeBytes: true,
  createdAt: true,
  uploadedBy: { select: { id: true, fullName: true } },
} satisfies Prisma.AttachmentSelect;

const attachmentFileSelect = {
  id: true,
  requestId: true,
  originalName: true,
  storedName: true,
  mimeType: true,
  fileSizeBytes: true,
  uploadedByUserId: true,
} satisfies Prisma.AttachmentSelect;

export type AttachmentSummary = Prisma.AttachmentGetPayload<{ select: typeof attachmentSelect }>;
export type AttachmentFile = Prisma.AttachmentGetPayload<{ select: typeof attachmentFileSelect }>;

export const attachmentRepository = {
  create(tx: DbClient, data: Prisma.AttachmentUncheckedCreateInput) {
    return tx.attachment.create({ data, select: attachmentSelect });
  },

  listByRequest(requestId: string): Promise<AttachmentSummary[]> {
    return prisma.attachment.findMany({
      where: { requestId },
      select: attachmentSelect,
      orderBy: { createdAt: "asc" },
    });
  },

  findFileById(attachmentId: string): Promise<AttachmentFile | null> {
    return prisma.attachment.findUnique({
      where: { id: attachmentId },
      select: attachmentFileSelect,
    });
  },

  countByRequest(requestId: string): Promise<number> {
    return prisma.attachment.count({ where: { requestId } });
  },
};
