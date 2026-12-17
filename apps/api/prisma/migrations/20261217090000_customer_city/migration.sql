-- ADR 034: the customer's city (chosen first) and city change requests.

-- CreateEnum
CREATE TYPE "CityChangeTiming" AS ENUM ('ASAP', 'AFTER_PLAN');

-- CreateEnum
CREATE TYPE "CityChangeStatus" AS ENUM ('PENDING', 'SCHEDULED', 'APPLIED', 'REJECTED', 'CANCELLED');

-- AlterTable
ALTER TABLE "customer_profile" ADD COLUMN     "cityId" UUID;

-- CreateTable
CREATE TABLE "city_change_request" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "fromCityId" UUID,
    "toCityId" UUID NOT NULL,
    "timing" "CityChangeTiming" NOT NULL,
    "status" "CityChangeStatus" NOT NULL DEFAULT 'PENDING',
    "byStaff" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(500),
    "decisionReason" VARCHAR(500),
    "decidedById" UUID,
    "decidedAt" TIMESTAMPTZ(3),
    "applyOn" DATE,
    "appliedAt" TIMESTAMPTZ(3),
    "cancelledDays" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "city_change_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "city_change_request_userId_status_idx" ON "city_change_request"("userId", "status");

-- CreateIndex
CREATE INDEX "city_change_request_status_applyOn_idx" ON "city_change_request"("status", "applyOn");

-- AddForeignKey
ALTER TABLE "customer_profile" ADD CONSTRAINT "customer_profile_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "city_change_request" ADD CONSTRAINT "city_change_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "city_change_request" ADD CONSTRAINT "city_change_request_fromCityId_fkey" FOREIGN KEY ("fromCityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "city_change_request" ADD CONSTRAINT "city_change_request_toCityId_fkey" FOREIGN KEY ("toCityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "city_change_request" ADD CONSTRAINT "city_change_request_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Existing customers: the city of their default address, else of their latest address.
UPDATE "customer_profile" cp
SET "cityId" = a."cityId"
FROM (
  SELECT DISTINCT ON ("userId") "userId", "cityId"
  FROM "customer_address"
  WHERE "deletedAt" IS NULL
  ORDER BY "userId", "isDefault" DESC, "createdAt" DESC
) a
WHERE a."userId" = cp."userId" AND cp."cityId" IS NULL;

-- One open request (waiting or scheduled) per customer.
CREATE UNIQUE INDEX "city_change_request_one_open"
  ON "city_change_request" ("userId") WHERE "status" IN ('PENDING', 'SCHEDULED');
