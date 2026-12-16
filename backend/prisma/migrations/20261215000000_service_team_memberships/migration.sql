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
CREATE INDEX "service_team_memberships_technician_id_is_active_idx" ON "service_team_memberships"("technician_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "service_team_memberships_service_team_id_technician_id_key" ON "service_team_memberships"("service_team_id", "technician_id");

-- AddForeignKey
ALTER TABLE "service_team_memberships" ADD CONSTRAINT "service_team_memberships_service_team_id_fkey" FOREIGN KEY ("service_team_id") REFERENCES "service_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_team_memberships" ADD CONSTRAINT "service_team_memberships_technician_id_fkey" FOREIGN KEY ("technician_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
