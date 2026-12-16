import "dotenv/config";
import { PrismaClient, UserAccountStatus } from "@prisma/client";
import bcrypt from "bcrypt";
import crypto from "node:crypto";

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
  console.log("[seed] Roles/categories/teams/admin seed complete.");
  console.log(`[seed] Admin: ${adminEmail}`);
  if (generatedAdminPassword) {
    console.log(
      `[seed] Generated admin password (store securely, shown once): ${generatedAdminPassword}`,
    );
  } else if (existingAdmin) {
    console.log("[seed] Existing admin account preserved (password unchanged).");
  }
  console.log("[seed] Note: change the seeded admin password after first login.");
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
