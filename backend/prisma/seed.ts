import "dotenv/config";
import { PrismaClient, UserAccountStatus } from "@prisma/client";
import bcrypt from "bcrypt";
import crypto from "node:crypto";
import { formatUserCode, prefixForRole } from "../src/constants/userCode";
import type { RoleCode } from "../src/constants/roles";

const prisma = new PrismaClient();

const ROLES = [
  { code: "STUDENT", name: "Student", description: "Can submit and track own campus service requests." },
  { code: "INSTRUCTOR", name: "Instructor / Academic Staff", description: "Can submit and track own campus service requests." },
  { code: "ADMIN_STAFF", name: "Administrative Staff", description: "Can submit and track own campus service requests." },
  { code: "COORDINATOR", name: "Service Desk Coordinator", description: "Reviews, prioritizes, and assigns service requests." },
  { code: "TECHNICIAN", name: "Service Technician", description: "Works on assigned requests and records progress/resolution." },
  { code: "SUPERVISOR", name: "Service Supervisor", description: "Monitors operations, escalations, and service performance." },
  { code: "SYSTEM_ADMIN", name: "System Administrator", description: "Manages users, roles, categories, configuration, and audits." },
  { code: "MANAGEMENT", name: "University Management", description: "Views authorized read-only summaries and reports." },
] as const;

const CATEGORIES = [
  { code: "ELECTRICAL", name: "Electrical Services", description: "Lighting, power outlets, and electrical facility issues.", sortOrder: 1 },
  { code: "WATER", name: "Water Supply", description: "Water availability, supply points, plumbing, or leaks.", sortOrder: 2 },
  { code: "DORMITORY", name: "Dormitory Services", description: "Residence facilities and shared dormitory areas.", sortOrder: 3 },
  { code: "INTERNET", name: "Internet / Network Services", description: "Campus Wi-Fi and network connection issues.", sortOrder: 4 },
  { code: "LAB_CLASSROOM", name: "Laboratory / Classroom Services", description: "Teaching rooms and laboratory facilities.", sortOrder: 5 },
] as const;

const TEAMS = [
  { name: "Electrical Services", categoryCode: "ELECTRICAL" },
  { name: "Water Services", categoryCode: "WATER" },
  { name: "Dormitory Services", categoryCode: "DORMITORY" },
  { name: "ICT / Network Services", categoryCode: "INTERNET" },
  { name: "Laboratory & Classroom Services", categoryCode: "LAB_CLASSROOM" },
] as const;

const SERVICES = [
  { categoryCode: "ELECTRICAL", name: "Lighting and power sockets", description: "Faulty lights, switches, or power outlets.", sortOrder: 1 },
  { categoryCode: "ELECTRICAL", name: "Electrical safety hazard", description: "Exposed wiring, sparks, or unsafe equipment.", sortOrder: 2 },
  { categoryCode: "WATER", name: "Water supply interruption", description: "No water or low pressure at a supply point.", sortOrder: 1 },
  { categoryCode: "WATER", name: "Leak or plumbing repair", description: "Leaking pipes, taps, or sanitary fixtures.", sortOrder: 2 },
  { categoryCode: "DORMITORY", name: "Dormitory facility repair", description: "Beds, doors, windows, and shared-area fixtures.", sortOrder: 1 },
  { categoryCode: "DORMITORY", name: "Dormitory cleaning or sanitation", description: "Waste, sanitation, and shared-area cleaning.", sortOrder: 2 },
  { categoryCode: "INTERNET", name: "Wi-Fi connectivity issue", description: "Cannot connect or intermittent wireless access.", sortOrder: 1 },
  { categoryCode: "INTERNET", name: "Network port or lab network", description: "Wired port, lab network, or switch issues.", sortOrder: 2 },
  { categoryCode: "LAB_CLASSROOM", name: "Classroom equipment", description: "Projectors, boards, furniture, and classroom fittings.", sortOrder: 1 },
  { categoryCode: "LAB_CLASSROOM", name: "Laboratory facility issue", description: "Lab benches, utilities, and laboratory fittings.", sortOrder: 2 },
] as const;

/**
 * Development/testing accounts, one per supported role.
 *
 * IMPORTANT: these are only provisioned when NODE_ENV is not "production" and
 * SEED_DEMO_USERS is not "false". Production accounts must be created through
 * the approved administrator user-provisioning API.
 */
const DEMO_USERS = [
  { role: "STUDENT", email: "demo.student@inu.edu.et", fullName: "Demo Student", universityId: "INU-DEMO-001", department: "Software Engineering" },
  { role: "INSTRUCTOR", email: "demo.instructor@inu.edu.et", fullName: "Demo Instructor", universityId: "INU-DEMO-002", department: "Software Engineering" },
  { role: "ADMIN_STAFF", email: "demo.adminstaff@inu.edu.et", fullName: "Demo Administrative Staff", universityId: "INU-DEMO-003", department: "Registrar Office" },
  { role: "COORDINATOR", email: "demo.coordinator@inu.edu.et", fullName: "Demo Service Coordinator", universityId: "INU-DEMO-004", department: "Campus Service Desk" },
  { role: "TECHNICIAN", email: "demo.technician@inu.edu.et", fullName: "Demo Service Technician", universityId: "INU-DEMO-005", department: "Electrical Maintenance", teamCategoryCode: "ELECTRICAL" },
  { role: "SUPERVISOR", email: "demo.supervisor@inu.edu.et", fullName: "Demo Service Supervisor", universityId: "INU-DEMO-006", department: "Campus Services" },
  { role: "MANAGEMENT", email: "demo.management@inu.edu.et", fullName: "Demo Management", universityId: "INU-DEMO-007", department: "University Management" },
  { role: "SYSTEM_ADMIN", email: "demo.sysadmin@inu.edu.et", fullName: "Demo System Administrator", universityId: "INU-DEMO-008", department: "ICT / System Administration" },
] as const;

const DEFAULT_DEMO_PASSWORD = "CampServe123!";

async function seedDemoAccounts(): Promise<void> {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  if (nodeEnv === "production" || process.env.SEED_DEMO_USERS === "false") {
    console.log(
      "[seed] Demo accounts skipped (NODE_ENV=production or SEED_DEMO_USERS=false).",
    );
    return;
  }

  const password = process.env.SEED_DEMO_PASSWORD?.trim() || DEFAULT_DEMO_PASSWORD;
  let createdCount = 0;

  for (const demo of DEMO_USERS) {
    const email = demo.email.toLowerCase();
    const role = await prisma.role.findUnique({ where: { code: demo.role } });
    if (!role) {
      console.warn(`[seed] Role ${demo.role} is missing; skipping ${email}.`);
      continue;
    }

    // Existing accounts are preserved: passwords and personal details are
    // never overwritten by a repeat seed run.
    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          fullName: demo.fullName,
          universityId: demo.universityId,
          department: demo.department,
          passwordHash: await bcrypt.hash(password, 12),
          status: UserAccountStatus.ACTIVE,
          isEmailVerified: true,
        },
      });
      createdCount += 1;
    }

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: { isActive: true },
      create: { userId: user.id, roleId: role.id, isActive: true },
    });

    if ("teamCategoryCode" in demo && demo.teamCategoryCode) {
      const team = await prisma.serviceTeam.findFirst({
        where: { category: { code: demo.teamCategoryCode }, isActive: true },
        orderBy: { name: "asc" },
      });
      if (team) {
        await prisma.serviceTeamMembership.upsert({
          where: {
            serviceTeamId_technicianId: { serviceTeamId: team.id, technicianId: user.id },
          },
          update: { isActive: true },
          create: { serviceTeamId: team.id, technicianId: user.id },
        });
      }
    }
  }

  console.log(
    `[seed] Demo accounts ready for ${DEMO_USERS.length} roles (${createdCount} newly created).`,
  );
  if (createdCount > 0) {
    console.log(`[seed] Demo password for newly created accounts: ${password}`);
  }
  console.log("[seed] Existing demo accounts keep their passwords (never overwritten).");
  console.log("[seed] Development-only accounts; never provisioned when NODE_ENV=production.");
}

/**
 * Assigns CampServe IDs to accounts created before the identity system.
 * Existing codes are never changed, so this is safe to run repeatedly.
 */
async function backfillUserCodes(): Promise<void> {
  const users = await prisma.user.findMany({
    where: { userCode: null },
    select: {
      id: true,
      createdAt: true,
      roles: {
        where: { isActive: true },
        select: { role: { select: { code: true } } },
        orderBy: { assignedAt: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  for (const user of users) {
    const role = user.roles[0]?.role.code as RoleCode | undefined;
    const prefix = prefixForRole(role ?? "STUDENT");
    const year = user.createdAt.getFullYear();
    const sequence = await prisma.userCodeSequence.upsert({
      where: { prefix_year: { prefix, year } },
      update: { value: { increment: 1 } },
      create: { prefix, year, value: 1 },
      select: { value: true },
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { userCode: formatUserCode(prefix, year, sequence.value) },
    });
  }

  if (users.length > 0) {
    console.log(`[seed] CampServe IDs assigned to ${users.length} existing account(s).`);
  }
}

async function main() {
  console.log("[seed] Starting INU CampServe seed...");

  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description, isSystem: true },
      create: { ...role, isSystem: true },
    });
  }

  for (const category of CATEGORIES) {
    await prisma.serviceCategory.upsert({
      where: { code: category.code },
      update: { name: category.name, description: category.description, isActive: true, sortOrder: category.sortOrder },
      create: { ...category, isActive: true },
    });
  }

  for (const team of TEAMS) {
    const category = await prisma.serviceCategory.findUnique({ where: { code: team.categoryCode } });
    await prisma.serviceTeam.upsert({
      where: { name: team.name },
      update: { categoryId: category?.id ?? null, isActive: true },
      create: { name: team.name, categoryId: category?.id ?? null, isActive: true },
    });
  }

  for (const service of SERVICES) {
    const category = await prisma.serviceCategory.findUnique({ where: { code: service.categoryCode } });
    if (!category) continue;
    await prisma.service.upsert({
      where: { categoryId_name: { categoryId: category.id, name: service.name } },
      update: { description: service.description, sortOrder: service.sortOrder, isActive: true },
      create: {
        categoryId: category.id,
        name: service.name,
        description: service.description,
        sortOrder: service.sortOrder,
        isActive: true,
      },
    });
  }

  // Optional development admin account (local/dev only). Password is hashed; never stored in plain text.
  // If SEED_ADMIN_PASSWORD is not supplied, a random password is generated and printed once.
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() || "admin@inu.edu.et";
  const suppliedAdminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  let admin;
  let generatedAdminPassword: string | null = null;

  if (existingAdmin) {
    admin = await prisma.user.update({
      where: { email: adminEmail },
      data: {
        fullName: "System Administrator",
        status: UserAccountStatus.ACTIVE,
        isEmailVerified: true,
      },
    });
  } else {
    const adminPassword =
      suppliedAdminPassword || `${crypto.randomBytes(18).toString("base64url")}1aA`;
    if (!suppliedAdminPassword) generatedAdminPassword = adminPassword;

    admin = await prisma.user.create({
      data: {
        email: adminEmail,
        fullName: "System Administrator",
        universityId: "INU-ADMIN-001",
        department: "ICT / System Administration",
        passwordHash: await bcrypt.hash(adminPassword, 12),
        status: UserAccountStatus.ACTIVE,
        isEmailVerified: true,
      },
    });
  }

  const adminRole = await prisma.role.findUnique({ where: { code: "SYSTEM_ADMIN" } });
  if (adminRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
      update: { isActive: true },
      create: { userId: admin.id, roleId: adminRole.id, isActive: true },
    });
  }

  // Sanity marker (no request data seeded by default to avoid fake production-like records).
  console.log("[seed] Roles/categories/teams/services/admin seed complete.");
  console.log(`[seed] Admin: ${adminEmail}`);
  if (generatedAdminPassword) {
    console.log(
      `[seed] Generated admin password (store securely, shown once): ${generatedAdminPassword}`,
    );
  } else if (existingAdmin) {
    console.log("[seed] Existing admin account preserved (password unchanged).");
  }
  console.log("[seed] Note: change the seeded admin password after first login.");

  await seedDemoAccounts();
  await backfillUserCodes();
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
