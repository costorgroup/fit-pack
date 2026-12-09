-- CreateEnum
CREATE TYPE "DeliveryMode" AS ENUM ('MULTIPLE_DAILY', 'DAILY', 'EVERY_TWO_DAYS');

-- CreateEnum
CREATE TYPE "AllergenControl" AS ENUM ('ABSENT_FROM_SITE', 'CONTROLLED', 'NOT_CONTROLLED');

-- CreateEnum
CREATE TYPE "AllergenDeclaration" AS ENUM ('NONE', 'DECLARED', 'NEEDS_FOLLOW_UP');

-- CreateEnum
CREATE TYPE "MenuCycleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PackageStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PriceBookStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PromotionKind" AS ENUM ('PERCENT', 'FIXED');

-- AlterTable
ALTER TABLE "customer_profile" ADD COLUMN     "allergenDeclaration" "AllergenDeclaration";

-- CreateTable
CREATE TABLE "kitchen_allergen_capability" (
    "kitchenId" UUID NOT NULL,
    "allergenId" UUID NOT NULL,
    "control" "AllergenControl" NOT NULL,
    "evidence" VARCHAR(500) NOT NULL,
    "reviewedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedById" UUID,

    CONSTRAINT "kitchen_allergen_capability_pkey" PRIMARY KEY ("kitchenId","allergenId")
);

-- CreateTable
CREATE TABLE "recipe_kitchen_capability" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "validatedHoldingHours" INTEGER NOT NULL,
    "evidence" VARCHAR(500) NOT NULL,
    "validatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validatedById" UUID,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "recipe_kitchen_capability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_slot" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "mealCategory" "MealCategory" NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "meal_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_program" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "diet_program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_cycle" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "MenuCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMPTZ(3),
    "publishedById" UUID,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdById" UUID,

    CONSTRAINT "menu_cycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_day" (
    "id" UUID NOT NULL,
    "menuCycleId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "localDate" DATE NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "note" VARCHAR(300),

    CONSTRAINT "menu_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_option" (
    "id" UUID NOT NULL,
    "menuDayId" UUID NOT NULL,
    "mealSlotId" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "portionTiers" "PortionTier"[],
    "priceSupplement" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "defaultPriority" INTEGER NOT NULL DEFAULT 100,
    "capacityLimit" INTEGER,

    CONSTRAINT "menu_option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_option_program" (
    "menuOptionId" UUID NOT NULL,
    "programId" UUID NOT NULL,

    CONSTRAINT "menu_option_program_pkey" PRIMARY KEY ("menuOptionId","programId")
);

-- CreateTable
CREATE TABLE "package_template" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "status" "PackageStatus" NOT NULL DEFAULT 'DRAFT',
    "displayRank" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "package_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_slot" (
    "id" UUID NOT NULL,
    "packageTemplateId" UUID NOT NULL,
    "mealSlotId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "package_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_duration" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "consumptionDays" INTEGER NOT NULL,
    "isTrial" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plan_duration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_mode_setting" (
    "id" UUID NOT NULL,
    "serviceAreaId" UUID NOT NULL,
    "mode" "DeliveryMode" NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "minHoldingHours" INTEGER NOT NULL,
    "orderLeadHours" INTEGER NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "storageNote" VARCHAR(500) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "delivery_mode_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_period" (
    "id" UUID NOT NULL,
    "serviceAreaId" UUID NOT NULL,
    "mode" "DeliveryMode" NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,

    CONSTRAINT "delivery_period_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_period_slot" (
    "deliveryPeriodId" UUID NOT NULL,
    "mealSlotId" UUID NOT NULL,

    CONSTRAINT "delivery_period_slot_pkey" PRIMARY KEY ("deliveryPeriodId","mealSlotId")
);

-- CreateTable
CREATE TABLE "delivery_window_template" (
    "id" UUID NOT NULL,
    "deliveryPeriodId" UUID NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "dayOffset" INTEGER NOT NULL DEFAULT 0,
    "weekdays" INTEGER[],
    "maxStops" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "delivery_window_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_assumption_set" (
    "id" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(3) NOT NULL,
    "laborPerMeal" DECIMAL(14,2) NOT NULL,
    "energyPerMeal" DECIMAL(14,2) NOT NULL,
    "packingPerMeal" DECIMAL(14,2) NOT NULL,
    "deliveryCostPerDrop" DECIMAL(14,2) NOT NULL,
    "paymentFeePercent" DECIMAL(5,2) NOT NULL,
    "wasteAllowancePercent" DECIMAL(5,2) NOT NULL,
    "overheadPerMeal" DECIMAL(14,2) NOT NULL,
    "minContributionMarginPercent" DECIMAL(5,2) NOT NULL,
    "note" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "cost_assumption_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_book" (
    "id" UUID NOT NULL,
    "cityId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "status" "PriceBookStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveFrom" TIMESTAMPTZ(3),
    "effectiveTo" TIMESTAMPTZ(3),
    "defaultVatRatePercent" DECIMAL(5,2) NOT NULL,
    "notes" VARCHAR(1000),
    "clonedFromId" UUID,
    "publishedAt" TIMESTAMPTZ(3),
    "publishedById" UUID,
    "publishOverrideReason" VARCHAR(500),
    "publishEvaluation" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdById" UUID,

    CONSTRAINT "price_book_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_price" (
    "id" UUID NOT NULL,
    "priceBookId" UUID NOT NULL,
    "packageTemplateId" UUID NOT NULL,
    "durationId" UUID NOT NULL,
    "portionTier" "PortionTier" NOT NULL,
    "deliveryMode" "DeliveryMode" NOT NULL,
    "daysPerWeek" INTEGER NOT NULL,
    "grossAmount" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "package_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zone_surcharge" (
    "id" UUID NOT NULL,
    "priceBookId" UUID NOT NULL,
    "deliveryZoneId" UUID NOT NULL,
    "amountPerDrop" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "zone_surcharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "PromotionKind" NOT NULL,
    "value" DECIMAL(14,2) NOT NULL,
    "maxDiscountAmount" DECIMAL(14,2),
    "minSubtotal" DECIMAL(14,2),
    "validFrom" TIMESTAMPTZ(3) NOT NULL,
    "validTo" TIMESTAMPTZ(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "firstOrderOnly" BOOLEAN NOT NULL DEFAULT false,
    "maxRedemptions" INTEGER,
    "perCustomerLimit" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdById" UUID,

    CONSTRAINT "promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "priceBookId" UUID NOT NULL,
    "packagePriceId" UUID NOT NULL,
    "promotionId" UUID,
    "addressId" UUID NOT NULL,
    "deliveryZoneId" UUID NOT NULL,
    "kitchenId" UUID NOT NULL,
    "programId" UUID,
    "deliveryMode" "DeliveryMode" NOT NULL,
    "portionTier" "PortionTier" NOT NULL,
    "daysPerWeek" INTEGER NOT NULL,
    "windows" JSONB NOT NULL,
    "consumptionDays" INTEGER NOT NULL,
    "mealCount" INTEGER NOT NULL,
    "dropCount" INTEGER NOT NULL,
    "firstConsumptionDate" DATE NOT NULL,
    "firstDeliveryDate" DATE NOT NULL,
    "packageAmount" DECIMAL(14,2) NOT NULL,
    "deliverySurcharge" DECIMAL(14,2) NOT NULL,
    "discountAmount" DECIMAL(14,2) NOT NULL,
    "totalAmount" DECIMAL(14,2) NOT NULL,
    "netAmount" DECIMAL(14,2) NOT NULL,
    "vatAmount" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "breakdown" JSONB NOT NULL,
    "warnings" JSONB NOT NULL,
    "blockers" JSONB NOT NULL,
    "calcVersion" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recipe_kitchen_capability_kitchenId_recipeVersionId_idx" ON "recipe_kitchen_capability"("kitchenId", "recipeVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "meal_slot_code_key" ON "meal_slot"("code");

-- CreateIndex
CREATE UNIQUE INDEX "diet_program_code_key" ON "diet_program"("code");

-- CreateIndex
CREATE INDEX "menu_cycle_kitchenId_status_startDate_idx" ON "menu_cycle"("kitchenId", "status", "startDate");

-- CreateIndex
CREATE INDEX "menu_day_localDate_kitchenId_idx" ON "menu_day"("localDate", "kitchenId");

-- CreateIndex
CREATE UNIQUE INDEX "menu_day_menuCycleId_localDate_key" ON "menu_day"("menuCycleId", "localDate");

-- CreateIndex
CREATE INDEX "menu_option_recipeVersionId_idx" ON "menu_option"("recipeVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "menu_option_menuDayId_mealSlotId_recipeVersionId_key" ON "menu_option"("menuDayId", "mealSlotId", "recipeVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "package_template_code_key" ON "package_template"("code");

-- CreateIndex
CREATE UNIQUE INDEX "package_slot_packageTemplateId_mealSlotId_key" ON "package_slot"("packageTemplateId", "mealSlotId");

-- CreateIndex
CREATE UNIQUE INDEX "plan_duration_code_key" ON "plan_duration"("code");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_mode_setting_serviceAreaId_mode_key" ON "delivery_mode_setting"("serviceAreaId", "mode");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_period_serviceAreaId_mode_code_key" ON "delivery_period"("serviceAreaId", "mode", "code");

-- CreateIndex
CREATE INDEX "delivery_window_template_deliveryPeriodId_isActive_idx" ON "delivery_window_template"("deliveryPeriodId", "isActive");

-- CreateIndex
CREATE INDEX "cost_assumption_set_kitchenId_effectiveFrom_idx" ON "cost_assumption_set"("kitchenId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "price_book_cityId_status_effectiveFrom_idx" ON "price_book"("cityId", "status", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "package_price_combo_key" ON "package_price"("priceBookId", "packageTemplateId", "durationId", "portionTier", "deliveryMode", "daysPerWeek");

-- CreateIndex
CREATE UNIQUE INDEX "zone_surcharge_priceBookId_deliveryZoneId_key" ON "zone_surcharge"("priceBookId", "deliveryZoneId");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_code_key" ON "promotion"("code");

-- CreateIndex
CREATE INDEX "quote_userId_createdAt_idx" ON "quote"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "kitchen_allergen_capability" ADD CONSTRAINT "kitchen_allergen_capability_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kitchen_allergen_capability" ADD CONSTRAINT "kitchen_allergen_capability_allergenId_fkey" FOREIGN KEY ("allergenId") REFERENCES "allergen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_kitchen_capability" ADD CONSTRAINT "recipe_kitchen_capability_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_kitchen_capability" ADD CONSTRAINT "recipe_kitchen_capability_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_cycle" ADD CONSTRAINT "menu_cycle_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_day" ADD CONSTRAINT "menu_day_menuCycleId_fkey" FOREIGN KEY ("menuCycleId") REFERENCES "menu_cycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_day" ADD CONSTRAINT "menu_day_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_option" ADD CONSTRAINT "menu_option_menuDayId_fkey" FOREIGN KEY ("menuDayId") REFERENCES "menu_day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_option" ADD CONSTRAINT "menu_option_mealSlotId_fkey" FOREIGN KEY ("mealSlotId") REFERENCES "meal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_option" ADD CONSTRAINT "menu_option_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_option_program" ADD CONSTRAINT "menu_option_program_menuOptionId_fkey" FOREIGN KEY ("menuOptionId") REFERENCES "menu_option"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_option_program" ADD CONSTRAINT "menu_option_program_programId_fkey" FOREIGN KEY ("programId") REFERENCES "diet_program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_slot" ADD CONSTRAINT "package_slot_packageTemplateId_fkey" FOREIGN KEY ("packageTemplateId") REFERENCES "package_template"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_slot" ADD CONSTRAINT "package_slot_mealSlotId_fkey" FOREIGN KEY ("mealSlotId") REFERENCES "meal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_mode_setting" ADD CONSTRAINT "delivery_mode_setting_serviceAreaId_fkey" FOREIGN KEY ("serviceAreaId") REFERENCES "service_area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_period" ADD CONSTRAINT "delivery_period_serviceAreaId_fkey" FOREIGN KEY ("serviceAreaId") REFERENCES "service_area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_period_slot" ADD CONSTRAINT "delivery_period_slot_deliveryPeriodId_fkey" FOREIGN KEY ("deliveryPeriodId") REFERENCES "delivery_period"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_period_slot" ADD CONSTRAINT "delivery_period_slot_mealSlotId_fkey" FOREIGN KEY ("mealSlotId") REFERENCES "meal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_window_template" ADD CONSTRAINT "delivery_window_template_deliveryPeriodId_fkey" FOREIGN KEY ("deliveryPeriodId") REFERENCES "delivery_period"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_assumption_set" ADD CONSTRAINT "cost_assumption_set_kitchenId_fkey" FOREIGN KEY ("kitchenId") REFERENCES "kitchen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_book" ADD CONSTRAINT "price_book_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_price" ADD CONSTRAINT "package_price_priceBookId_fkey" FOREIGN KEY ("priceBookId") REFERENCES "price_book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_price" ADD CONSTRAINT "package_price_packageTemplateId_fkey" FOREIGN KEY ("packageTemplateId") REFERENCES "package_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_price" ADD CONSTRAINT "package_price_durationId_fkey" FOREIGN KEY ("durationId") REFERENCES "plan_duration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zone_surcharge" ADD CONSTRAINT "zone_surcharge_priceBookId_fkey" FOREIGN KEY ("priceBookId") REFERENCES "price_book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zone_surcharge" ADD CONSTRAINT "zone_surcharge_deliveryZoneId_fkey" FOREIGN KEY ("deliveryZoneId") REFERENCES "delivery_zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote" ADD CONSTRAINT "quote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote" ADD CONSTRAINT "quote_priceBookId_fkey" FOREIGN KEY ("priceBookId") REFERENCES "price_book"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote" ADD CONSTRAINT "quote_packagePriceId_fkey" FOREIGN KEY ("packagePriceId") REFERENCES "package_price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote" ADD CONSTRAINT "quote_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Integrity rules (ADR 008, ADR 009)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE "kitchen_allergen_capability"
  ADD CONSTRAINT "kitchen_allergen_capability_evidence" CHECK (length(trim("evidence")) > 0);
ALTER TABLE "recipe_kitchen_capability"
  ADD CONSTRAINT "recipe_kitchen_capability_hours" CHECK ("validatedHoldingHours" > 0 AND "validatedHoldingHours" <= 240),
  ADD CONSTRAINT "recipe_kitchen_capability_evidence" CHECK (length(trim("evidence")) > 0);
-- One active validation per kitchen + recipe version; revoked rows stay as history.
CREATE UNIQUE INDEX "recipe_kitchen_capability_one_active" ON "recipe_kitchen_capability" ("kitchenId", "recipeVersionId") WHERE "revokedAt" IS NULL;

ALTER TABLE "menu_cycle"
  ADD CONSTRAINT "menu_cycle_dates" CHECK ("endDate" >= "startDate" AND "endDate" - "startDate" <= 62);
ALTER TABLE "menu_option"
  ADD CONSTRAINT "menu_option_supplement" CHECK ("priceSupplement" >= 0),
  ADD CONSTRAINT "menu_option_capacity" CHECK ("capacityLimit" IS NULL OR "capacityLimit" > 0),
  ADD CONSTRAINT "menu_option_tiers" CHECK (cardinality("portionTiers") > 0);
ALTER TABLE "package_slot"
  ADD CONSTRAINT "package_slot_quantity" CHECK ("quantity" BETWEEN 1 AND 3);
ALTER TABLE "plan_duration"
  ADD CONSTRAINT "plan_duration_days" CHECK ("consumptionDays" BETWEEN 1 AND 60);
ALTER TABLE "delivery_mode_setting"
  ADD CONSTRAINT "delivery_mode_setting_hours" CHECK ("minHoldingHours" > 0 AND "orderLeadHours" >= 0);
ALTER TABLE "delivery_window_template"
  ADD CONSTRAINT "delivery_window_minutes" CHECK ("startMinute" >= 0 AND "endMinute" <= 1440 AND "endMinute" - "startMinute" BETWEEN 60 AND 240),
  ADD CONSTRAINT "delivery_window_offset" CHECK ("dayOffset" IN (-1, 0)),
  ADD CONSTRAINT "delivery_window_weekdays" CHECK (cardinality("weekdays") > 0 AND "weekdays" <@ ARRAY[1,2,3,4,5,6,7]),
  ADD CONSTRAINT "delivery_window_capacity" CHECK ("maxStops" > 0);

ALTER TABLE "cost_assumption_set"
  ADD CONSTRAINT "cost_assumption_non_negative" CHECK (
    "laborPerMeal" >= 0 AND "energyPerMeal" >= 0 AND "packingPerMeal" >= 0 AND
    "deliveryCostPerDrop" >= 0 AND "overheadPerMeal" >= 0),
  ADD CONSTRAINT "cost_assumption_percents" CHECK (
    "paymentFeePercent" BETWEEN 0 AND 20 AND "wasteAllowancePercent" BETWEEN 0 AND 50 AND
    "minContributionMarginPercent" BETWEEN 0 AND 90);

ALTER TABLE "price_book"
  ADD CONSTRAINT "price_book_vat" CHECK ("defaultVatRatePercent" BETWEEN 0 AND 100),
  ADD CONSTRAINT "price_book_validity" CHECK ("effectiveTo" IS NULL OR ("effectiveFrom" IS NOT NULL AND "effectiveTo" > "effectiveFrom")),
  ADD CONSTRAINT "price_book_published_dated" CHECK ("status" <> 'PUBLISHED' OR ("effectiveFrom" IS NOT NULL AND "publishedAt" IS NOT NULL));
-- At most one open-ended published book per city; successors close their predecessor.
CREATE UNIQUE INDEX "price_book_one_open" ON "price_book" ("cityId") WHERE "status" = 'PUBLISHED' AND "effectiveTo" IS NULL;
ALTER TABLE "package_price"
  ADD CONSTRAINT "package_price_amount" CHECK ("grossAmount" > 0),
  ADD CONSTRAINT "package_price_days" CHECK ("daysPerWeek" IN (5, 6, 7)),
  ADD CONSTRAINT "package_price_vat" CHECK ("vatRatePercent" BETWEEN 0 AND 100);
ALTER TABLE "zone_surcharge"
  ADD CONSTRAINT "zone_surcharge_amount" CHECK ("amountPerDrop" >= 0);

ALTER TABLE "promotion"
  ADD CONSTRAINT "promotion_value" CHECK ("value" > 0 AND ("kind" <> 'PERCENT' OR "value" <= 100)),
  ADD CONSTRAINT "promotion_limits" CHECK (
    ("maxDiscountAmount" IS NULL OR "maxDiscountAmount" > 0) AND
    ("minSubtotal" IS NULL OR "minSubtotal" >= 0) AND
    ("maxRedemptions" IS NULL OR "maxRedemptions" > 0) AND "perCustomerLimit" > 0),
  ADD CONSTRAINT "promotion_validity" CHECK ("validTo" IS NULL OR "validTo" > "validFrom"),
  ADD CONSTRAINT "promotion_code_upper" CHECK ("code" = upper("code"));

ALTER TABLE "quote"
  ADD CONSTRAINT "quote_amounts" CHECK (
    "packageAmount" > 0 AND "deliverySurcharge" >= 0 AND "discountAmount" >= 0 AND
    "totalAmount" >= 0 AND "netAmount" >= 0 AND "vatAmount" >= 0),
  ADD CONSTRAINT "quote_rsd" CHECK ("currency" = 'RSD');

-- Evidence tables: append-only (fp_append_only from the Phase 2 migration).
CREATE TRIGGER "quote_append_only" BEFORE UPDATE OR DELETE ON "quote"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "cost_assumption_append_only" BEFORE UPDATE OR DELETE ON "cost_assumption_set"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();

-- Validations are revoked, never edited or deleted.
CREATE FUNCTION "fp_recipe_capability_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Recipe kitchen validations are history and cannot be deleted.' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD."revokedAt" IS NOT NULL OR NEW."revokedAt" IS NULL
     OR (to_jsonb(NEW) - 'revokedAt') <> (to_jsonb(OLD) - 'revokedAt') THEN
    RAISE EXCEPTION 'Only revoking a validation (setting revokedAt once) is allowed.' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "recipe_kitchen_capability_history" BEFORE UPDATE OR DELETE ON "recipe_kitchen_capability"
  FOR EACH ROW EXECUTE FUNCTION "fp_recipe_capability_guard"();

-- Menu options may only reference approved recipe versions (spec §7.3).
CREATE FUNCTION "fp_menu_option_recipe_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  version_status "RecipeVersionStatus";
BEGIN
  SELECT "status" INTO version_status FROM "recipe_version" WHERE "id" = NEW."recipeVersionId";
  IF version_status IS DISTINCT FROM 'APPROVED' THEN
    RAISE EXCEPTION 'Menu options must use an approved recipe version (got %).', version_status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "menu_option_recipe_approved" BEFORE INSERT OR UPDATE OF "recipeVersionId" ON "menu_option"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_option_recipe_guard"();

-- Published or archived menu cycles are frozen: days and options cannot change.
CREATE FUNCTION "fp_menu_child_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cycle_id uuid;
  cycle_status "MenuCycleStatus";
BEGIN
  IF TG_TABLE_NAME = 'menu_day' THEN
    IF TG_OP = 'DELETE' THEN cycle_id := OLD."menuCycleId"; ELSE cycle_id := NEW."menuCycleId"; END IF;
  ELSIF TG_TABLE_NAME = 'menu_option' THEN
    SELECT d."menuCycleId" INTO cycle_id FROM "menu_day" d
      WHERE d."id" = (CASE WHEN TG_OP = 'DELETE' THEN OLD."menuDayId" ELSE NEW."menuDayId" END);
  ELSE
    SELECT d."menuCycleId" INTO cycle_id FROM "menu_option" o JOIN "menu_day" d ON d."id" = o."menuDayId"
      WHERE o."id" = (CASE WHEN TG_OP = 'DELETE' THEN OLD."menuOptionId" ELSE NEW."menuOptionId" END);
  END IF;
  SELECT "status" INTO cycle_status FROM "menu_cycle" WHERE "id" = cycle_id;
  IF cycle_status IS NOT NULL AND cycle_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Menu cycle % is % and cannot be edited.', cycle_id, cycle_status USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "menu_day_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "menu_day"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_child_guard"();
CREATE TRIGGER "menu_option_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "menu_option"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_child_guard"();
CREATE TRIGGER "menu_option_program_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "menu_option_program"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_child_guard"();

CREATE FUNCTION "fp_menu_cycle_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  workflow_cols text[] := ARRAY['status','publishedAt','publishedById','archivedAt','updatedAt'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" <> 'DRAFT' THEN
      RAISE EXCEPTION 'Only draft menu cycles can be deleted.' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."status" <> 'DRAFT' AND (to_jsonb(NEW) - workflow_cols) <> (to_jsonb(OLD) - workflow_cols) THEN
    RAISE EXCEPTION 'Menu cycle % is % and its content cannot change.', OLD."id", OLD."status" USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW."status" <> OLD."status" AND NOT (
       (OLD."status" = 'DRAFT' AND NEW."status" IN ('PUBLISHED', 'ARCHIVED')) OR
       (OLD."status" = 'PUBLISHED' AND NEW."status" = 'ARCHIVED')) THEN
    RAISE EXCEPTION 'Invalid menu cycle transition % → %.', OLD."status", NEW."status" USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "menu_cycle_workflow" BEFORE UPDATE OR DELETE ON "menu_cycle"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_cycle_guard"();

-- Price books: drafts are editable; a published book only gets its effectiveTo closed once.
CREATE FUNCTION "fp_price_book_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" <> 'DRAFT' THEN
      RAISE EXCEPTION 'Only draft price books can be deleted.' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."status" = 'DRAFT' THEN
    RETURN NEW;
  END IF;
  IF OLD."status" = 'PUBLISHED' AND NEW."status" = 'PUBLISHED' AND OLD."effectiveTo" IS NULL
     AND NEW."effectiveTo" IS NOT NULL
     AND (to_jsonb(NEW) - ARRAY['effectiveTo','updatedAt']) = (to_jsonb(OLD) - ARRAY['effectiveTo','updatedAt']) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Price book % is % and cannot change.', OLD."id", OLD."status" USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER "price_book_workflow" BEFORE UPDATE OR DELETE ON "price_book"
  FOR EACH ROW EXECUTE FUNCTION "fp_price_book_guard"();

CREATE FUNCTION "fp_price_book_child_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  book_id uuid;
  book_status "PriceBookStatus";
BEGIN
  IF TG_OP = 'DELETE' THEN book_id := OLD."priceBookId"; ELSE book_id := NEW."priceBookId"; END IF;
  SELECT "status" INTO book_status FROM "price_book" WHERE "id" = book_id;
  IF book_status IS NOT NULL AND book_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Price book is % and its prices cannot change.', book_status USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "package_price_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "package_price"
  FOR EACH ROW EXECUTE FUNCTION "fp_price_book_child_guard"();
CREATE TRIGGER "zone_surcharge_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "zone_surcharge"
  FOR EACH ROW EXECUTE FUNCTION "fp_price_book_child_guard"();
