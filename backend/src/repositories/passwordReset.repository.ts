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

  // -------------------------------------------------------------------------
  // Email-delivered reset tokens (separate from the admin-issued codes above)
  // -------------------------------------------------------------------------

  createToken(
    db: DbClient,
    data: {
      userId: string;
      tokenHash: string;
      expiresAt: Date;
      requestedIp?: string | null;
      issuedByUserId?: string | null;
    },
  ) {
    return db.passwordResetToken.create({ data });
  },

  /** Supersedes any outstanding links so only the newest one can be used. */
  invalidateActiveTokensForUser(db: DbClient, userId: string) {
    return db.passwordResetToken.updateMany({
      where: { userId, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
  },

  findTokenByHash(tokenHash: string) {
    return prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true, status: true } } },
    });
  },

  /** Single-use consumption: succeeds only for an unused, unexpired token. */
  consumeToken(db: DbClient, id: string) {
    return db.passwordResetToken.updateMany({
      where: { id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
  },
};
