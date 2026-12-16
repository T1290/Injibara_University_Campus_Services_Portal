-- AlterEnum
-- Dedicated audit actions for campus-location administration.
-- Additive only: existing audit rows and enum values are preserved.
ALTER TYPE "AuditAction" ADD VALUE 'SERVICE_LOCATION_CREATED';

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'SERVICE_LOCATION_UPDATED';
