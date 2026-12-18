import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { validateManifest } from "../src/constants/accountManifest";
import type { RoleCode } from "../src/constants/roles";
import { syncRoleProfiles } from "../src/services/roleProfile.service";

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
 * Synchronizes roles and role profiles for the 32-account manifest. It never
 * creates accounts and never assigns or changes email addresses: email is an
 * explicit administrator-provided field managed in User Management.
 * Accounts outside the manifest are archived (not deleted) so historical
 * records keep valid references.
 */
async function seedManifestAccounts(): Promise<void> {
  // Fails loudly before any database change if the manifest is inconsistent.
  const entries = validateManifest();

  const isProduction = (process.env.NODE_ENV ?? "development") === "production";
  if (isProduction && process.env.SEED_MANIFEST_ACCOUNTS !== "true") {
    console.log("[seed] Manifest accounts skipped in production (SEED_MANIFEST_ACCOUNTS != true).");
    return;
  }

  const manifestUserIds: string[] = [];
  const missing: string[] = [];

  for (const entry of entries) {
    const role = await prisma.role.findUnique({ where: { code: entry.role } });
    if (!role) throw new Error(`[seed] Role ${entry.role} is missing`);

    const user = await prisma.user.findFirst({
      where: { fullName: entry.fullName },
      orderBy: { status: "asc" },
    });
    if (!user) {
      missing.push(entry.fullName);
      continue;
    }

    manifestUserIds.push(user.id);

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: { isActive: true },
      create: { userId: user.id, roleId: role.id, isActive: true },
    });

    await syncRoleProfiles(prisma, user.id, [entry.role as RoleCode]);
  }

  // Accounts outside the manifest are archived (never deleted) so historical
  // requests, notifications and audit records keep valid references. Archived
  // accounts are excluded from user management and cannot authenticate.
  const archived = await prisma.user.updateMany({
    where: { id: { notIn: manifestUserIds }, archivedAt: null },
    data: {
      status: "INACTIVE",
      archivedAt: new Date(),
      tokenVersion: { increment: 1 },
    },
  });

  console.log(
    `[seed] Manifest ready: ${manifestUserIds.length}/${entries.length} accounts matched by name. Archived: ${archived.count}.`,
  );
  if (missing.length > 0) {
    console.warn(
      `[seed] No account found for: ${missing.join(", ")}. Create them in User Management with an explicit university email.`,
    );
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

  await seedManifestAccounts();

  console.log("[seed] Done.");
}

main()
  .catch((error) => {
    console.error("[seed] Failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
