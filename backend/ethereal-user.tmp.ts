import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
const p = new PrismaClient();
(async () => {
  const email = "ethereal.ui@inu.test";
  const existing = await p.user.findUnique({ where: { email } });
  if (existing) {
    await p.auditLog.deleteMany({ where: { OR: [{ actorUserId: existing.id }, { targetUserId: existing.id }] } });
    await p.passwordResetToken.deleteMany({ where: { userId: existing.id } });
    await p.userRole.deleteMany({ where: { userId: existing.id } });
    await p.user.delete({ where: { id: existing.id } });
  }
  const role = await p.role.findUniqueOrThrow({ where: { code: "STUDENT" } });
  const user = await p.user.create({
    data: { email, fullName: "Ethereal UI Test", passwordHash: await bcrypt.hash("OriginalPass1", 12), status: "ACTIVE" },
  });
  await p.userRole.create({ data: { userId: user.id, roleId: role.id } });
  console.log("created", user.id);
  await p.$disconnect();
})();
