import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db";

export const recoveryRequestSelect = {
  id: true,
  status: true,
  message: true,
  submittedIdentifier: true,
  resolutionNote: true,
  notificationId: true,
  createdAt: true,
  updatedAt: true,
  requester: {
    select: {
      id: true,
      fullName: true,
      email: true,
      universityId: true,
      department: true,
      status: true,
      roles: {
        where: { isActive: true },
        select: { role: { select: { code: true, name: true } } },
      },
    },
  },
  handledBy: { select: { id: true, fullName: true } },
} satisfies Prisma.PasswordRecoveryRequestSelect;

export type RecoveryRequestRecord = Prisma.PasswordRecoveryRequestGetPayload<{
  select: typeof recoveryRequestSelect;
}>;

export const passwordRecoveryRepository = {
  list(where: Prisma.PasswordRecoveryRequestWhereInput, skip: number, take: number) {
    return prisma.passwordRecoveryRequest.findMany({
      where,
      select: recoveryRequestSelect,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
  },

  count(where: Prisma.PasswordRecoveryRequestWhereInput) {
    return prisma.passwordRecoveryRequest.count({ where });
  },

  findById(id: string) {
    return prisma.passwordRecoveryRequest.findUnique({
      where: { id },
      select: recoveryRequestSelect,
    });
  },

  update(id: string, data: Prisma.PasswordRecoveryRequestUpdateInput) {
    return prisma.passwordRecoveryRequest.update({
      where: { id },
      data,
      select: recoveryRequestSelect,
    });
  },
};
