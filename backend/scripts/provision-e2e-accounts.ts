import "dotenv/config";
import fs from "node:fs";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

/**
 * Provisions the eight role accounts in the dedicated E2E database.
 * Idempotent (upsert by email); never touches the development database.
 */
function readEnv(file: string, key: string): string {
  const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => l.startsWith(`${key}=`));
  if (!line) throw new Error(`${key} is not configured in ${file}`);
  return line.split("=").slice(1).join("=").trim().replace(/^"|"$/g, "");
}

const testUrl = readEnv(".env.test", "TEST_DATABASE_URL");
const databaseName = new URL(testUrl).pathname.replace(/^\//, "");
if (databaseName !== "inu_campserve_test_ci") {
  throw new Error(`Refusing to provision: target database is "${databaseName}", expected inu_campserve_test_ci`);
}

const E2E_PASSWORD = process.env.E2E_PROVISION_PASSWORD ?? "E2eTestPass1!";
const ACCOUNTS: Array<{ role: string; email: string; name: string }> = [
  { role: "SYSTEM_ADMIN", email: "e2e.admin@inu.edu.et", name: "E2E System Administrator" },
  { role: "STUDENT", email: "e2e.student@inu.edu.et", name: "E2E Student" },
  { role: "INSTRUCTOR", email: "e2e.instructor@inu.edu.et", name: "E2E Instructor" },
  { role: "ADMIN_STAFF", email: "e2e.adminstaff@inu.edu.et", name: "E2E Administrative Staff" },
  { role: "COORDINATOR", email: "e2e.coordinator@inu.edu.et", name: "E2E Coordinator" },
  { role: "TECHNICIAN", email: "e2e.technician@inu.edu.et", name: "E2E Technician" },
  // Approved second E2E-only technician so reassignment (A -> B) can be tested.
  { role: "TECHNICIAN", email: "e2e.technician2@inu.edu.et", name: "E2E Technician Two" },
  { role: "SUPERVISOR", email: "e2e.supervisor@inu.edu.et", name: "E2E Supervisor" },
  { role: "MANAGEMENT", email: "e2e.management@inu.edu.et", name: "E2E Management" },
];

const prisma = new PrismaClient({ datasources: { db: { url: testUrl } } });

async function main() {
  console.log(`Provisioning into: ${databaseName}`);
  const passwordHash = await bcrypt.hash(E2E_PASSWORD, 12);
  for (const account of ACCOUNTS) {
    const role = await prisma.role.upsert({
      where: { code: account.role },
      update: {},
      create: { code: account.role, name: account.role, description: `Seeded role ${account.role}` },
    });
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: { status: "ACTIVE" },
      create: { email: account.email, fullName: account.name, passwordHash, status: "ACTIVE" },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: { isActive: true },
      create: { userId: user.id, roleId: role.id, isActive: true },
    });
  }
  console.log(`Provisioned ${ACCOUNTS.length} role accounts (passwords hashed, never printed).`);
  await prisma.$disconnect();
}

void main();
