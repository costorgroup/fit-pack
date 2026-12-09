-- Purchase order numbers (PO-000001).
CREATE SEQUENCE "purchase_order_number_seq" START 1;

-- CreateEnum
CREATE TYPE "StockLotStatus" AS ENUM ('AVAILABLE', 'QUARANTINED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('RECEIPT', 'CONSUME', 'WASTE', 'ADJUST', 'RETURN');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'RELEASED', 'CONSUMED');

-- CreateEnum
CREATE TYPE "ProcurementPlanStatus" AS ENUM ('DRAFT', 'APPROVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ProductionBatchStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'QC_PENDING', 'APPROVED_FOR_PACKING', 'PACKED', 'RELEASED', 'REJECTED');

-- CreateEnum
CREATE TYPE "QcResult" AS ENUM ('PASS', 'FAIL');

-- CreateEnum
CREATE TYPE "PackageUnitStatus" AS ENUM ('PACKED', 'VERIFIED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "ManifestStatus" AS ENUM ('OPEN', 'VERIFIED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ConsumptionDayStatus" ADD VALUE 'IN_PRODUCTION';
ALTER TYPE "ConsumptionDayStatus" ADD VALUE 'PACKED';

-- AlterTable
ALTER TABLE "meal_selection" ADD COLUMN     "productionBatchId" UUID;

-- CreateTable
CREATE TABLE "storage_location" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "minTempC" DECIMAL(5,1),
    "maxTempC" DECIMAL(5,1),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storage_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_lot" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "ingredientId" UUID,
    "packagingSkuId" UUID,
    "supplierId" UUID,
    "lotCode" VARCHAR(80) NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL,
    "expiryDate" DATE,
    "receivedQuantity" DECIMAL(14,4) NOT NULL,
    "unitCost" DECIMAL(18,6) NOT NULL,
    "storageLocationId" UUID,
    "status" "StockLotStatus" NOT NULL DEFAULT 'AVAILABLE',
    "goodsReceiptLineId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_lot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movement" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantity" DECIMAL(14,4) NOT NULL,
    "productionBatchId" UUID,
    "reason" VARCHAR(300),
    "actorUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reservation" (
    "id" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "productionBatchId" UUID NOT NULL,
    "quantity" DECIMAL(14,4) NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procurement_plan" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "status" "ProcurementPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "includeForecast" BOOLEAN NOT NULL,
    "bufferPercent" DECIMAL(5,2) NOT NULL,
    "estimatedTotal" DECIMAL(14,2),
    "notes" JSONB,
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,
    "approvedById" UUID,
    "approvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "procurement_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procurement_plan_item" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "ingredientId" UUID,
    "packagingSkuId" UUID,
    "name" VARCHAR(160) NOT NULL,
    "canonicalUnit" VARCHAR(8) NOT NULL,
    "committedDemand" DECIMAL(14,4) NOT NULL,
    "forecastDemand" DECIMAL(14,4) NOT NULL,
    "usableStock" DECIMAL(14,4) NOT NULL,
    "incoming" DECIMAL(14,4) NOT NULL,
    "buffer" DECIMAL(14,4) NOT NULL,
    "shortage" DECIMAL(14,4) NOT NULL,
    "supplierId" UUID,
    "supplierIngredientId" UUID,
    "packQuantity" DECIMAL(14,4),
    "packUnitLabel" VARCHAR(40),
    "packPrice" DECIMAL(14,2),
    "vatRatePercent" DECIMAL(5,2),
    "proposedPacks" INTEGER NOT NULL,
    "packs" INTEGER NOT NULL,
    "estimatedCost" DECIMAL(14,2),
    "overrideReason" VARCHAR(300),

    CONSTRAINT "procurement_plan_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order" (
    "id" UUID NOT NULL,
    "number" VARCHAR(20) NOT NULL DEFAULT ('PO-'::text || lpad((nextval('purchase_order_number_seq'::regclass))::text, 6, '0'::text)),
    "supplierId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "procurementPlanId" UUID,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "expectedDeliveryDate" DATE,
    "estimatedTotal" DECIMAL(14,2) NOT NULL,
    "notes" VARCHAR(1000),
    "sentAt" TIMESTAMPTZ(3),
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "purchase_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_line" (
    "id" UUID NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "ingredientId" UUID,
    "packagingSkuId" UUID,
    "supplierIngredientId" UUID,
    "description" VARCHAR(200) NOT NULL,
    "packs" INTEGER NOT NULL,
    "packQuantity" DECIMAL(14,4) NOT NULL,
    "packPrice" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,
    "receivedPacks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "purchase_order_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipt" (
    "id" UUID NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receivedById" UUID,
    "documentRef" VARCHAR(120),
    "notes" VARCHAR(1000),

    CONSTRAINT "goods_receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipt_line" (
    "id" UUID NOT NULL,
    "receiptId" UUID NOT NULL,
    "purchaseOrderLineId" UUID NOT NULL,
    "acceptedPacks" INTEGER NOT NULL,
    "rejectedPacks" INTEGER NOT NULL DEFAULT 0,
    "lotCode" VARCHAR(80) NOT NULL,
    "expiryDate" DATE,
    "actualPackPrice" DECIMAL(14,2) NOT NULL,
    "temperatureC" DECIMAL(5,1),
    "qualityNote" VARCHAR(300),

    CONSTRAINT "goods_receipt_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_plan" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "productionDate" DATE NOT NULL,
    "lockedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedById" UUID,
    "demandSnapshot" JSONB NOT NULL,

    CONSTRAINT "production_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_batch" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "planId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "portionTier" "PortionTier" NOT NULL,
    "plannedPortions" INTEGER NOT NULL,
    "producedPortions" INTEGER,
    "wastedPortions" INTEGER,
    "status" "ProductionBatchStatus" NOT NULL DEFAULT 'PLANNED',
    "estimatedMaterialCost" DECIMAL(14,2),
    "actualMaterialCost" DECIMAL(14,2),
    "useByAt" TIMESTAMPTZ(3),
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "approvedAt" TIMESTAMPTZ(3),
    "approvedById" UUID,
    "rejectedReason" VARCHAR(500),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "production_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_requirement" (
    "id" UUID NOT NULL,
    "productionBatchId" UUID NOT NULL,
    "ingredientId" UUID,
    "packagingSkuId" UUID,
    "name" VARCHAR(160) NOT NULL,
    "canonicalUnit" VARCHAR(8) NOT NULL,
    "requiredQuantity" DECIMAL(14,4) NOT NULL,

    CONSTRAINT "production_requirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_quality_check" (
    "id" UUID NOT NULL,
    "productionBatchId" UUID NOT NULL,
    "checkName" VARCHAR(300) NOT NULL,
    "result" "QcResult" NOT NULL,
    "measurement" VARCHAR(200),
    "correctiveAction" VARCHAR(500),
    "recordedById" UUID,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "production_quality_check_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_unit" (
    "id" UUID NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "productionBatchId" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "mealSelectionId" UUID NOT NULL,
    "unitIndex" INTEGER NOT NULL,
    "consumptionDayId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "manifestId" UUID NOT NULL,
    "useByAt" TIMESTAMPTZ(3),
    "allergens" VARCHAR(32)[],
    "status" "PackageUnitStatus" NOT NULL DEFAULT 'PACKED',
    "packedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMPTZ(3),
    "verifiedById" UUID,

    CONSTRAINT "package_unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "packing_manifest" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deliveryDate" DATE NOT NULL,
    "windowTemplateId" UUID NOT NULL,
    "status" "ManifestStatus" NOT NULL DEFAULT 'OPEN',
    "verifiedAt" TIMESTAMPTZ(3),
    "verifiedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "packing_manifest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "storage_location_kitchenId_code_key" ON "storage_location"("kitchenId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "stock_lot_goodsReceiptLineId_key" ON "stock_lot"("goodsReceiptLineId");

-- CreateIndex
CREATE INDEX "stock_lot_kitchenId_ingredientId_expiryDate_idx" ON "stock_lot"("kitchenId", "ingredientId", "expiryDate");

-- CreateIndex
CREATE INDEX "stock_lot_kitchenId_packagingSkuId_expiryDate_idx" ON "stock_lot"("kitchenId", "packagingSkuId", "expiryDate");

-- CreateIndex
CREATE INDEX "stock_movement_lotId_idx" ON "stock_movement"("lotId");

-- CreateIndex
CREATE INDEX "stock_movement_kitchenId_createdAt_idx" ON "stock_movement"("kitchenId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movement_productionBatchId_idx" ON "stock_movement"("productionBatchId");

-- CreateIndex
CREATE INDEX "stock_reservation_lotId_status_idx" ON "stock_reservation"("lotId", "status");

-- CreateIndex
CREATE INDEX "stock_reservation_productionBatchId_idx" ON "stock_reservation"("productionBatchId");

-- CreateIndex
CREATE INDEX "procurement_plan_kitchenId_computedAt_idx" ON "procurement_plan"("kitchenId", "computedAt");

-- CreateIndex
CREATE INDEX "procurement_plan_item_planId_idx" ON "procurement_plan_item"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_order_number_key" ON "purchase_order"("number");

-- CreateIndex
CREATE INDEX "purchase_order_kitchenId_status_idx" ON "purchase_order"("kitchenId", "status");

-- CreateIndex
CREATE INDEX "purchase_order_line_purchaseOrderId_idx" ON "purchase_order_line"("purchaseOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "production_plan_kitchenId_productionDate_key" ON "production_plan"("kitchenId", "productionDate");

-- CreateIndex
CREATE UNIQUE INDEX "production_batch_code_key" ON "production_batch"("code");

-- CreateIndex
CREATE INDEX "production_batch_kitchenId_status_idx" ON "production_batch"("kitchenId", "status");

-- CreateIndex
CREATE INDEX "production_requirement_productionBatchId_idx" ON "production_requirement"("productionBatchId");

-- CreateIndex
CREATE INDEX "production_quality_check_productionBatchId_idx" ON "production_quality_check"("productionBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "package_unit_code_key" ON "package_unit"("code");

-- CreateIndex
CREATE INDEX "package_unit_consumptionDayId_idx" ON "package_unit"("consumptionDayId");

-- CreateIndex
CREATE UNIQUE INDEX "package_unit_mealSelectionId_unitIndex_key" ON "package_unit"("mealSelectionId", "unitIndex");

-- CreateIndex
CREATE INDEX "packing_manifest_kitchenId_deliveryDate_idx" ON "packing_manifest"("kitchenId", "deliveryDate");

-- CreateIndex
CREATE UNIQUE INDEX "packing_manifest_subscriptionId_deliveryDate_windowTemplate_key" ON "packing_manifest"("subscriptionId", "deliveryDate", "windowTemplateId");

-- AddForeignKey
ALTER TABLE "meal_selection" ADD CONSTRAINT "meal_selection_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storage_location" ADD CONSTRAINT "storage_location_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_lot" ADD CONSTRAINT "stock_lot_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_lot" ADD CONSTRAINT "stock_lot_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_lot" ADD CONSTRAINT "stock_lot_packagingSkuId_fkey" FOREIGN KEY ("packagingSkuId") REFERENCES "packaging_sku"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_lot" ADD CONSTRAINT "stock_lot_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_lot" ADD CONSTRAINT "stock_lot_storageLocationId_fkey" FOREIGN KEY ("storageLocationId") REFERENCES "storage_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_lot" ADD CONSTRAINT "stock_lot_goodsReceiptLineId_fkey" FOREIGN KEY ("goodsReceiptLineId") REFERENCES "goods_receipt_line"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movement" ADD CONSTRAINT "stock_movement_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "stock_lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movement" ADD CONSTRAINT "stock_movement_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservation" ADD CONSTRAINT "stock_reservation_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "stock_lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservation" ADD CONSTRAINT "stock_reservation_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_plan" ADD CONSTRAINT "procurement_plan_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procurement_plan_item" ADD CONSTRAINT "procurement_plan_item_planId_fkey" FOREIGN KEY ("planId") REFERENCES "procurement_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_procurementPlanId_fkey" FOREIGN KEY ("procurementPlanId") REFERENCES "procurement_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_order_line_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt" ADD CONSTRAINT "goods_receipt_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_line" ADD CONSTRAINT "goods_receipt_line_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "goods_receipt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_line" ADD CONSTRAINT "goods_receipt_line_purchaseOrderLineId_fkey" FOREIGN KEY ("purchaseOrderLineId") REFERENCES "purchase_order_line"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_plan" ADD CONSTRAINT "production_plan_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_batch" ADD CONSTRAINT "production_batch_planId_fkey" FOREIGN KEY ("planId") REFERENCES "production_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_batch" ADD CONSTRAINT "production_batch_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_requirement" ADD CONSTRAINT "production_requirement_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_quality_check" ADD CONSTRAINT "production_quality_check_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_unit" ADD CONSTRAINT "package_unit_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_unit" ADD CONSTRAINT "package_unit_manifestId_fkey" FOREIGN KEY ("manifestId") REFERENCES "packing_manifest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Integrity rules (ADR 011)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE "stock_lot"
  ADD CONSTRAINT "stock_lot_one_item" CHECK (("ingredientId" IS NULL) <> ("packagingSkuId" IS NULL)),
  ADD CONSTRAINT "stock_lot_quantities" CHECK ("receivedQuantity" > 0 AND "unitCost" >= 0);

ALTER TABLE "stock_movement"
  ADD CONSTRAINT "stock_movement_sign" CHECK (
    ("type" = 'RECEIPT' AND "quantity" > 0) OR
    ("type" IN ('CONSUME', 'WASTE', 'RETURN') AND "quantity" < 0) OR
    ("type" = 'ADJUST' AND "quantity" <> 0));

ALTER TABLE "stock_reservation"
  ADD CONSTRAINT "stock_reservation_quantity" CHECK ("quantity" > 0);

ALTER TABLE "procurement_plan"
  ADD CONSTRAINT "procurement_plan_dates" CHECK ("toDate" >= "fromDate" AND "toDate" - "fromDate" <= 31),
  ADD CONSTRAINT "procurement_plan_buffer" CHECK ("bufferPercent" BETWEEN 0 AND 100);
ALTER TABLE "procurement_plan_item"
  ADD CONSTRAINT "procurement_item_one_item" CHECK (("ingredientId" IS NULL) <> ("packagingSkuId" IS NULL)),
  ADD CONSTRAINT "procurement_item_packs" CHECK ("packs" >= 0 AND "proposedPacks" >= 0);

ALTER TABLE "purchase_order_line"
  ADD CONSTRAINT "purchase_order_line_one_item" CHECK (("ingredientId" IS NULL) <> ("packagingSkuId" IS NULL)),
  ADD CONSTRAINT "purchase_order_line_quantities" CHECK (
    "packs" > 0 AND "packQuantity" > 0 AND "packPrice" >= 0 AND "receivedPacks" BETWEEN 0 AND "packs");
ALTER TABLE "goods_receipt_line"
  ADD CONSTRAINT "goods_receipt_line_packs" CHECK (
    "acceptedPacks" >= 0 AND "rejectedPacks" >= 0 AND "acceptedPacks" + "rejectedPacks" > 0 AND "actualPackPrice" >= 0);

ALTER TABLE "production_batch"
  ADD CONSTRAINT "production_batch_portions" CHECK (
    "plannedPortions" > 0 AND ("producedPortions" IS NULL OR "producedPortions" >= 0) AND
    ("wastedPortions" IS NULL OR "wastedPortions" >= 0));
ALTER TABLE "production_requirement"
  ADD CONSTRAINT "production_requirement_one_item" CHECK (("ingredientId" IS NULL) <> ("packagingSkuId" IS NULL)),
  ADD CONSTRAINT "production_requirement_quantity" CHECK ("requiredQuantity" > 0);
ALTER TABLE "package_unit"
  ADD CONSTRAINT "package_unit_index" CHECK ("unitIndex" BETWEEN 1 AND 3);

-- A meal day is consumed from the entitlement exactly once (at production lock).
CREATE UNIQUE INDEX "entitlement_one_consume_per_day" ON "entitlement_entry" ("consumptionDayId") WHERE "type" = 'CONSUME';

CREATE TRIGGER "stock_movement_append_only" BEFORE UPDATE OR DELETE ON "stock_movement"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "quality_check_append_only" BEFORE UPDATE OR DELETE ON "production_quality_check"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();

-- Physical on-hand of a lot (Σ movements) can never go below zero.
CREATE FUNCTION "fp_stock_balance_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  on_hand numeric;
BEGIN
  SELECT COALESCE(SUM("quantity"), 0) INTO on_hand FROM "stock_movement" WHERE "lotId" = NEW."lotId";
  IF on_hand < 0 THEN
    RAISE EXCEPTION 'Stock lot % would go negative (%).', NEW."lotId", on_hand USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "stock_balance_non_negative" AFTER INSERT ON "stock_movement"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "fp_stock_balance_guard"();
