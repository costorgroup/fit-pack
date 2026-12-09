-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PLANNED', 'READY_FOR_DISPATCH', 'LOADED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RouteStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StopStatus" AS ENUM ('PENDING', 'ARRIVED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "DeliveryScanType" AS ENUM ('PICKUP', 'RETURN');

-- CreateEnum
CREATE TYPE "DeliveryExceptionType" AS ENUM ('CUSTOMER_ABSENT', 'WRONG_ADDRESS', 'DAMAGED', 'TEMPERATURE', 'PAYMENT_REFUSED', 'MISSING_PACKAGE', 'EXPIRED', 'OTHER');

-- CreateEnum
CREATE TYPE "DeliveryExceptionStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateEnum
CREATE TYPE "DeliveryResolution" AS ENUM ('REATTEMPT', 'DISCARD');

-- CreateEnum
CREATE TYPE "CashShiftStatus" AS ENUM ('OPEN', 'SUBMITTED', 'RECONCILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PackageUnitStatus" ADD VALUE 'DELIVERED';
ALTER TYPE "PackageUnitStatus" ADD VALUE 'RETURNED';

-- CreateTable
CREATE TABLE "vehicle" (
    "id" UUID NOT NULL,
    "cityId" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "capacityParcels" INTEGER NOT NULL,
    "refrigerated" BOOLEAN NOT NULL,
    "maxTempC" DECIMAL(4,1),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_profile" (
    "userId" UUID NOT NULL,
    "cityId" UUID NOT NULL,
    "defaultVehicleId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "driver_profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "delivery_batch" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "dispatchDate" DATE NOT NULL,
    "windowTemplateId" UUID NOT NULL,
    "windowStartMinute" INTEGER NOT NULL,
    "windowEndMinute" INTEGER NOT NULL,
    "deliveryMode" "DeliveryMode" NOT NULL,
    "consumptionDates" DATE[],
    "addressSnapshot" JSONB NOT NULL,
    "lat" DECIMAL(9,6) NOT NULL,
    "lng" DECIMAL(9,6) NOT NULL,
    "codAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'PLANNED',
    "manifestId" UUID,
    "stopId" UUID,
    "loadedAt" TIMESTAMPTZ(3),
    "deliveredAt" TIMESTAMPTZ(3),
    "failedAt" TIMESTAMPTZ(3),
    "onTime" BOOLEAN,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "delivery_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_route" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "kitchenId" UUID NOT NULL,
    "dispatchDate" DATE NOT NULL,
    "windowStartMinute" INTEGER NOT NULL,
    "windowEndMinute" INTEGER NOT NULL,
    "driverUserId" UUID,
    "vehicleId" UUID,
    "status" "RouteStatus" NOT NULL DEFAULT 'PLANNED',
    "mapProvider" VARCHAR(60) NOT NULL,
    "plannedDistanceKm" DECIMAL(8,2),
    "plannedDepartureAt" TIMESTAMPTZ(3),
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdById" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "delivery_route_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_stop" (
    "id" UUID NOT NULL,
    "routeId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "lat" DECIMAL(9,6) NOT NULL,
    "lng" DECIMAL(9,6) NOT NULL,
    "addressLabel" VARCHAR(300) NOT NULL,
    "etaAt" TIMESTAMPTZ(3),
    "windowBreach" BOOLEAN NOT NULL DEFAULT false,
    "status" "StopStatus" NOT NULL DEFAULT 'PENDING',
    "arrivedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "delivery_stop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_scan" (
    "id" UUID NOT NULL,
    "shipmentId" UUID NOT NULL,
    "packageUnitId" UUID NOT NULL,
    "type" "DeliveryScanType" NOT NULL,
    "actorUserId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_scan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_exception" (
    "id" UUID NOT NULL,
    "shipmentId" UUID NOT NULL,
    "stopId" UUID,
    "type" "DeliveryExceptionType" NOT NULL,
    "note" VARCHAR(500),
    "status" "DeliveryExceptionStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" "DeliveryResolution",
    "resolutionNote" VARCHAR(500),
    "resolvedById" UUID,
    "resolvedAt" TIMESTAMPTZ(3),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_exception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_temperature_record" (
    "id" UUID NOT NULL,
    "routeId" UUID NOT NULL,
    "stage" VARCHAR(20) NOT NULL,
    "valueC" DECIMAL(4,1) NOT NULL,
    "limitC" DECIMAL(4,1),
    "withinLimit" BOOLEAN NOT NULL,
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_temperature_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_cash_shift" (
    "id" UUID NOT NULL,
    "driverUserId" UUID NOT NULL,
    "shiftDate" DATE NOT NULL,
    "status" "CashShiftStatus" NOT NULL DEFAULT 'OPEN',
    "driverCountedAmount" DECIMAL(14,2),
    "submittedAt" TIMESTAMPTZ(3),
    "driverNote" VARCHAR(500),
    "countedAmount" DECIMAL(14,2),
    "discrepancy" DECIMAL(14,2),
    "reconciledById" UUID,
    "reconciledAt" TIMESTAMPTZ(3),
    "reconcileNote" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "driver_cash_shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_cash_collection" (
    "id" UUID NOT NULL,
    "shipmentId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "routeId" UUID NOT NULL,
    "driverUserId" UUID NOT NULL,
    "shiftId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "collectedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_cash_collection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_code_key" ON "vehicle"("code");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_batch_manifestId_key" ON "delivery_batch"("manifestId");

-- CreateIndex
CREATE INDEX "delivery_batch_kitchenId_dispatchDate_status_idx" ON "delivery_batch"("kitchenId", "dispatchDate", "status");

-- CreateIndex
CREATE INDEX "delivery_batch_stopId_idx" ON "delivery_batch"("stopId");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_batch_subscriptionId_dispatchDate_windowTemplateId_key" ON "delivery_batch"("subscriptionId", "dispatchDate", "windowTemplateId");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_route_code_key" ON "delivery_route"("code");

-- CreateIndex
CREATE INDEX "delivery_route_kitchenId_dispatchDate_idx" ON "delivery_route"("kitchenId", "dispatchDate");

-- CreateIndex
CREATE INDEX "delivery_route_driverUserId_dispatchDate_idx" ON "delivery_route"("driverUserId", "dispatchDate");

-- CreateIndex
CREATE INDEX "delivery_stop_routeId_sequence_idx" ON "delivery_stop"("routeId", "sequence");

-- CreateIndex
CREATE INDEX "delivery_scan_shipmentId_idx" ON "delivery_scan"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_scan_packageUnitId_type_key" ON "delivery_scan"("packageUnitId", "type");

-- CreateIndex
CREATE INDEX "delivery_exception_status_createdAt_idx" ON "delivery_exception"("status", "createdAt");

-- CreateIndex
CREATE INDEX "delivery_temperature_record_routeId_idx" ON "delivery_temperature_record"("routeId");

-- CreateIndex
CREATE UNIQUE INDEX "driver_cash_shift_driverUserId_shiftDate_key" ON "driver_cash_shift"("driverUserId", "shiftDate");

-- CreateIndex
CREATE UNIQUE INDEX "driver_cash_collection_shipmentId_key" ON "driver_cash_collection"("shipmentId");

-- CreateIndex
CREATE INDEX "driver_cash_collection_shiftId_idx" ON "driver_cash_collection"("shiftId");

-- AddForeignKey
ALTER TABLE "vehicle" ADD CONSTRAINT "vehicle_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_profile" ADD CONSTRAINT "driver_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_profile" ADD CONSTRAINT "driver_profile_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_profile" ADD CONSTRAINT "driver_profile_defaultVehicleId_fkey" FOREIGN KEY ("defaultVehicleId") REFERENCES "vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_batch" ADD CONSTRAINT "delivery_batch_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_batch" ADD CONSTRAINT "delivery_batch_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_batch" ADD CONSTRAINT "delivery_batch_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_batch" ADD CONSTRAINT "delivery_batch_manifestId_fkey" FOREIGN KEY ("manifestId") REFERENCES "packing_manifest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_batch" ADD CONSTRAINT "delivery_batch_stopId_fkey" FOREIGN KEY ("stopId") REFERENCES "delivery_stop"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_route" ADD CONSTRAINT "delivery_route_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_route" ADD CONSTRAINT "delivery_route_driverUserId_fkey" FOREIGN KEY ("driverUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_route" ADD CONSTRAINT "delivery_route_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_stop" ADD CONSTRAINT "delivery_stop_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "delivery_route"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_scan" ADD CONSTRAINT "delivery_scan_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "delivery_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_scan" ADD CONSTRAINT "delivery_scan_packageUnitId_fkey" FOREIGN KEY ("packageUnitId") REFERENCES "package_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_exception" ADD CONSTRAINT "delivery_exception_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "delivery_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_exception" ADD CONSTRAINT "delivery_exception_stopId_fkey" FOREIGN KEY ("stopId") REFERENCES "delivery_stop"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_temperature_record" ADD CONSTRAINT "delivery_temperature_record_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "delivery_route"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_shift" ADD CONSTRAINT "driver_cash_shift_driverUserId_fkey" FOREIGN KEY ("driverUserId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_collection" ADD CONSTRAINT "driver_cash_collection_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "delivery_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_collection" ADD CONSTRAINT "driver_cash_collection_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_collection" ADD CONSTRAINT "driver_cash_collection_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "delivery_route"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_cash_collection" ADD CONSTRAINT "driver_cash_collection_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "driver_cash_shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Integrity rules (ADR 012)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE "vehicle"
  ADD CONSTRAINT "vehicle_capacity" CHECK ("capacityParcels" > 0),
  ADD CONSTRAINT "vehicle_refrigeration" CHECK (NOT "refrigerated" OR "maxTempC" IS NOT NULL);

ALTER TABLE "delivery_batch"
  ADD CONSTRAINT "delivery_batch_window" CHECK (
    "windowStartMinute" BETWEEN 0 AND 1439 AND "windowEndMinute" > "windowStartMinute" AND "windowEndMinute" <= 1440),
  ADD CONSTRAINT "delivery_batch_cod" CHECK ("codAmount" >= 0),
  ADD CONSTRAINT "delivery_batch_dates" CHECK (cardinality("consumptionDates") BETWEEN 1 AND 2),
  -- A box leaves the kitchen only after packing verification (spec §7.10).
  ADD CONSTRAINT "delivery_batch_ready_needs_manifest" CHECK (
    "status" IN ('PLANNED', 'CANCELLED') OR "manifestId" IS NOT NULL),
  ADD CONSTRAINT "delivery_batch_delivered" CHECK (
    ("status" = 'DELIVERED') = ("deliveredAt" IS NOT NULL));

ALTER TABLE "delivery_route"
  ADD CONSTRAINT "delivery_route_window" CHECK (
    "windowStartMinute" BETWEEN 0 AND 1439 AND "windowEndMinute" > "windowStartMinute" AND "windowEndMinute" <= 1440),
  ADD CONSTRAINT "delivery_route_started_has_driver" CHECK (
    "status" IN ('PLANNED', 'CANCELLED') OR "driverUserId" IS NOT NULL);

ALTER TABLE "delivery_stop"
  ADD CONSTRAINT "delivery_stop_sequence" CHECK ("sequence" >= 1);

ALTER TABLE "driver_cash_collection"
  ADD CONSTRAINT "driver_cash_collection_amount" CHECK ("amount" > 0);

ALTER TABLE "driver_cash_shift"
  ADD CONSTRAINT "driver_cash_shift_reconciled" CHECK (
    "status" <> 'RECONCILED' OR ("countedAmount" IS NOT NULL AND "discrepancy" IS NOT NULL AND "reconciledById" IS NOT NULL));

-- Scans, temperature readings and cash collections are evidence: never edited or deleted.
CREATE TRIGGER "delivery_scan_append_only" BEFORE UPDATE OR DELETE ON "delivery_scan"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "delivery_temperature_append_only" BEFORE UPDATE OR DELETE ON "delivery_temperature_record"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "driver_cash_collection_append_only" BEFORE UPDATE OR DELETE ON "driver_cash_collection"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();

-- A reconciled cash shift is locked.
CREATE FUNCTION "fp_cash_shift_lock"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status" = 'RECONCILED' THEN
    RAISE EXCEPTION 'Cash shift % is reconciled and locked.', OLD."id" USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "driver_cash_shift_lock" BEFORE UPDATE OR DELETE ON "driver_cash_shift"
  FOR EACH ROW EXECUTE FUNCTION "fp_cash_shift_lock"();

-- No collection into a reconciled shift.
CREATE FUNCTION "fp_cash_collection_open_shift"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "driver_cash_shift" WHERE "id" = NEW."shiftId" AND "status" <> 'OPEN') THEN
    RAISE EXCEPTION 'Cash shift % is closed.', NEW."shiftId" USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "driver_cash_collection_open_shift" BEFORE INSERT ON "driver_cash_collection"
  FOR EACH ROW EXECUTE FUNCTION "fp_cash_collection_open_shift"();
