import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";

export type DbClient = Prisma.TransactionClient | typeof prisma;

export const passwordResetRepository = {
  invalidateActiveCodesForUser(db: DbClient, userId: string, reason: string) {
    return db.passwordResetCode.updateMany({
      where: {
        userId,
        usedAt: null,
        invalidatedAt: null,
      },
      data: {
        invalidatedAt: new Date(),
        invalidatedReason: reason,
      },
    });
  },

  create(
    db: DbClient,
    data: {
      userId: string;
      issuedByAdminId: string;
      codeHash: string;
      expiresAt: Date;
    },
  ) {
    return db.passwordResetCode.create({ data });
  },

  findUsableCandidates(userId: string) {
    return prisma.passwordResetCode.findMany({
      where: {
        userId,
        usedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id: string) {
    return prisma.passwordResetCode.findUnique({ where: { id } });
  },

  consume(
    db: DbClient,
    id: string,
    usedByUserId: string,
  ) {
    return db.passwordResetCode.updateMany({
      where: {
        id,
        usedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        usedAt: new Date(),
        usedByUserId,
      },
    });
  },

  invalidate(db: DbClient, id: string, reason: string) {
    return db.passwordResetCode.update({
      where: { id },
      data: {
        invalidatedAt: new Date(),
        invalidatedReason: reason,
      },
    });
  },
};
