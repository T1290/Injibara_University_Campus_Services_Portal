import "dotenv/config";
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { createRequest, updateRequest } from "../src/services/request.service";
import { assignRequest, acceptAssignment } from "../src/services/assignment.service";
import { submitResolution } from "../src/services/work.service";
import { userRepository } from "../src/repositories/user.repository";
import type { RoleCode } from "../src/constants/roles";

/**
 * E2E workflow fixtures for the isolated test database.
 *
 *   npx tsx scripts/e2e-fixtures.ts --kind submitted|reviewed|assigned|in-progress|resolved [--run-id ID] [--cleanup]
 *
 * Fixtures are created through the real application services so every state
 * follows the actual business rules. Only records tagged with the run id are
 * ever removed.
 */

const EXPECTED_DATABASE = "inu_campserve_test_ci";

function readTestUrl(): string {
  const line = fs
    .readFileSync(".env.test", "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("TEST_DATABASE_URL="));
  if (!line) throw new Error("TEST_DATABASE_URL is not configured in .env.test");
  return line.split("=").slice(1).join("=").trim().replace(/^"|"$/g, "");
}

function assertIsolatedTarget(url: string): string {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (name === "inu_campserve") throw new Error("Refusing to run fixtures against the development database");
  if (name !== EXPECTED_DATABASE) throw new Error(`Refusing to run fixtures against "${name}" - expected ${EXPECTED_DATABASE}`);
  return name;
}

const args = process.argv.slice(2);
const argValue = (flag: string, fallback?: string) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : fallback;
};
const kind = argValue("--kind", "submitted") as string;
const cleanupOnly = args.includes("--cleanup");
const runId = argValue("--run-id", `E2E-${Date.now()}-${Math.floor(Math.random() * 1000)}`) as string;

const meta = { ipAddress: "127.0.0.1", userAgent: "e2e-fixture" };
// E2E_FIXTURE_TARGET exists only so the refusal path can be tested without editing .env.test.
const testUrl = process.env.E2E_FIXTURE_TARGET ?? readTestUrl();
const prisma = new PrismaClient({ datasources: { db: { url: testUrl } } });

async function subjectFor(email: string) {
  const user = await userRepository.findByEmailWithRoles(email);
  if (!user) throw new Error(`E2E account ${email} does not exist - run provision-e2e-accounts.ts first`);
  const roles = user.roles.map((r) => r.role.code as RoleCode);
  if (roles.length === 0) throw new Error(`E2E account ${email} has no active role`);
  return { userId: user.id, roles, user };
}

async function ensureCatalog() {
  const category = await prisma.serviceCategory.upsert({
    where: { code: "ELECTRICAL" },
    update: { isActive: true },
    create: { code: "ELECTRICAL", name: "Electrical Services", isActive: true },
  });
  const team = await prisma.serviceTeam.upsert({
    where: { name: "Electrical Services" },
    update: { categoryId: category.id, isActive: true },
    create: { name: "Electrical Services", categoryId: category.id, isActive: true },
  });
  return { category, team };
}

async function cleanup() {
  const requests = await prisma.serviceRequest.findMany({
    where: { title: { startsWith: "E2E fixture" }, locationText: { contains: runId } },
    select: { id: true },
  });
  for (const request of requests) {
    await prisma.$transaction(async (tx) => {
      await tx.notification.deleteMany({ where: { requestId: request.id } });
      await tx.serviceRequest.delete({ where: { id: request.id } });
    });
  }
  return requests.length;
}

async function main() {
  const database = assertIsolatedTarget(testUrl);

  // The application services use the process DATABASE_URL, so it must also
  // point at the isolated database before any mutation can happen.
  const effective = process.env.DATABASE_URL ?? "";
  let effectiveName = "";
  try {
    effectiveName = new URL(effective).pathname.replace(/^\//, "");
  } catch {
    effectiveName = "";
  }
  if (effectiveName !== EXPECTED_DATABASE) {
    throw new Error(
      `Refusing to run fixtures: the effective DATABASE_URL targets "${effectiveName || "(none)"}", expected ${EXPECTED_DATABASE}`,
    );
  }

  if (cleanupOnly) {
    console.log(JSON.stringify({ database, runId, cleaned: await cleanup() }));
    return;
  }

  const student = await subjectFor("e2e.student@inu.edu.et");
  const coordinator = await subjectFor("e2e.coordinator@inu.edu.et");
  const technician = await subjectFor("e2e.technician@inu.edu.et");
  const technicianTwo = await subjectFor("e2e.technician2@inu.edu.et");
  const { category, team } = await ensureCatalog();

  for (const member of [technician, technicianTwo]) {
    await prisma.serviceTeamMembership.upsert({
      where: { serviceTeamId_technicianId: { serviceTeamId: team.id, technicianId: member.userId } },
      update: { isActive: true },
      create: { serviceTeamId: team.id, technicianId: member.userId },
    });
  }

  const request = await createRequest(
    student,
    {
      categoryId: category.id,
      title: `E2E fixture ${kind}`,
      description: `Fixture created by e2e-fixtures.ts (${runId}).`,
      locationText: `E2E fixture ${runId}`,
      priority: "MEDIUM",
    },
    meta,
  );

  if (kind === "reviewed" || kind === "assigned" || kind === "in-progress" || kind === "resolved") {
    await updateRequest(coordinator, request.id, { status: "UNDER_REVIEW" }, meta);
  }
  if (kind === "assigned" || kind === "in-progress" || kind === "resolved") {
    await assignRequest(
      coordinator,
      request.id,
      { serviceTeamId: team.id, assignedToUserId: technician.userId, assignmentNote: `Fixture ${runId}` },
      meta,
    );
  }
  if (kind === "in-progress" || kind === "resolved") {
    const active = await prisma.assignment.findFirstOrThrow({
      where: { requestId: request.id, status: "ACTIVE" },
      select: { id: true },
    });
    await acceptAssignment(technician, active.id, meta);
  }
  if (kind === "resolved") {
    await submitResolution(
      technician,
      request.id,
      {
        problemIdentified: "Fixture problem",
        workCompleted: "Fixture work completed",
        outcome: "Fixture outcome",
      },
      meta,
    );
  }

  // Validate the resulting state before handing the fixture to a test.
  const finalState = await prisma.serviceRequest.findUniqueOrThrow({
    where: { id: request.id },
    select: {
      referenceNumber: true,
      status: true,
      assignments: { where: { status: "ACTIVE" }, select: { id: true, assignedToUser: { select: { fullName: true } } } },
    },
  });

  console.log(
    JSON.stringify({
      database,
      runId,
      requestId: request.id,
      referenceNumber: finalState.referenceNumber,
      status: finalState.status,
      activeAssignmentId: finalState.assignments[0]?.id ?? null,
      assignee: finalState.assignments[0]?.assignedToUser?.fullName ?? null,
    }),
  );
}

main()
  .catch((error) => {
    console.error("[fixtures] Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
