# Increment 1 - Proposed Schema Addition: `ServiceTeamMembership`

## Status

**Approved and added to the schema on 2026-12-15 as a new additive migration.
The migration has not been applied to PostgreSQL.**

## Why it is needed

- The frontend catalog contract calls `GET /catalog/teams/:teamId/technicians`.
- Assignment eligibility requires proving that a technician belongs to the selected service team.
- The current schema has `ServiceTeam` and `Assignment`, but no technician-to-team membership.
  Assignment history alone cannot represent current membership (including members who have no
  assignment yet).

## Proposed Prisma model

```prisma
model ServiceTeamMembership {
  id            String   @id @default(uuid()) @db.Uuid
  serviceTeamId String   @map("service_team_id") @db.Uuid
  technicianId  String   @map("technician_id") @db.Uuid
  isActive      Boolean  @default(true) @map("is_active")
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt     DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)

  serviceTeam ServiceTeam @relation(fields: [serviceTeamId], references: [id], onDelete: Cascade)
  technician  User        @relation(fields: [technicianId], references: [id], onDelete: Cascade)

  @@unique([serviceTeamId, technicianId])
  @@index([technicianId, isActive])
  @@map("service_team_memberships")
}
```

Required relation additions to existing models:

```prisma
// User
teamMemberships ServiceTeamMembership[]

// ServiceTeam
memberships ServiceTeamMembership[]
```

## Proposed migration SQL (not applied)

```sql
-- CreateTable
CREATE TABLE "service_team_memberships" (
    "id" UUID NOT NULL,
    "service_team_id" UUID NOT NULL,
    "technician_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "service_team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_team_memberships_technician_id_is_active_idx"
  ON "service_team_memberships"("technician_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "service_team_memberships_service_team_id_technician_id_key"
  ON "service_team_memberships"("service_team_id", "technician_id");

-- AddForeignKey
ALTER TABLE "service_team_memberships"
  ADD CONSTRAINT "service_team_memberships_service_team_id_fkey"
  FOREIGN KEY ("service_team_id") REFERENCES "service_teams"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_team_memberships"
  ADD CONSTRAINT "service_team_memberships_technician_id_fkey"
  FOREIGN KEY ("technician_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
```

## Impact

- **Additive only:** one new table, two indexes and two foreign keys. No existing table, column or
  migration is changed.
- **Safe to apply after approval** on a database already migrated with the initial schema; it does
  not rewrite or lose existing data.
- Deleting a user or team removes its memberships (cascade), which is consistent with join-table
  semantics.
- After approval: add the model to `schema.prisma`, create a **new** migration
  (`--name service_team_memberships`), regenerate the Prisma client, and optionally extend the seed
  with sample memberships.

## Verification required before applying

- Confirm the target database and `_prisma_migrations` history (PostgreSQL credentials are
  currently unavailable).
- Apply only through an approved `prisma migrate` command; never edit the existing initial migration.
