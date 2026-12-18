-- CreateEnum
CREATE TYPE "PasswordRecoveryStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'PASSWORD_RECOVERY_REQUEST_RECEIVED';
ALTER TYPE "AuditAction" ADD VALUE 'PASSWORD_RECOVERY_REQUEST_UPDATED';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'PASSWORD_RECOVERY_REQUESTED';

-- CreateTable
CREATE TABLE "password_recovery_requests" (
    "id" UUID NOT NULL,
    "requester_user_id" UUID,
    "submitted_identifier" VARCHAR(255) NOT NULL,
    "message" TEXT NOT NULL,
    "status" "PasswordRecoveryStatus" NOT NULL DEFAULT 'PENDING',
    "handled_by_user_id" UUID,
    "resolution_note" TEXT,
    "notification_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "password_recovery_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_recovery_requests_notification_id_key" ON "password_recovery_requests"("notification_id");

-- CreateIndex
CREATE INDEX "password_recovery_requests_status_created_at_idx" ON "password_recovery_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "password_recovery_requests_requester_user_id_idx" ON "password_recovery_requests"("requester_user_id");

-- AddForeignKey
ALTER TABLE "password_recovery_requests" ADD CONSTRAINT "password_recovery_requests_requester_user_id_fkey" FOREIGN KEY ("requester_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_recovery_requests" ADD CONSTRAINT "password_recovery_requests_handled_by_user_id_fkey" FOREIGN KEY ("handled_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_recovery_requests" ADD CONSTRAINT "password_recovery_requests_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

