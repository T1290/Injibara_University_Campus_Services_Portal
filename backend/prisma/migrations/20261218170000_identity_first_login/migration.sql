-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.

ALTER TYPE "AuditAction" ADD VALUE 'USER_ACCOUNT_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'CAMPSERVE_ID_GENERATED';
ALTER TYPE "AuditAction" ADD VALUE 'TEMPORARY_PASSWORD_GENERATED';
ALTER TYPE "AuditAction" ADD VALUE 'FIRST_LOGIN_SUCCESS';
ALTER TYPE "AuditAction" ADD VALUE 'FIRST_LOGIN_PASSWORD_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'ACCOUNT_ACTIVATED';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "temporary_password_expires_at" TIMESTAMPTZ(6),
ADD COLUMN     "user_code" VARCHAR(40);

-- CreateTable
CREATE TABLE "user_code_sequences" (
    "id" UUID NOT NULL,
    "prefix" VARCHAR(10) NOT NULL,
    "year" INTEGER NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "user_code_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_code_sequences_prefix_year_key" ON "user_code_sequences"("prefix", "year");

-- CreateIndex
CREATE UNIQUE INDEX "users_user_code_key" ON "users"("user_code");
