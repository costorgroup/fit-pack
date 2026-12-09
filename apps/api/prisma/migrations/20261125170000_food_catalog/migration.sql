-- CreateEnum
CREATE TYPE "MeasureUnit" AS ENUM ('G', 'KG', 'ML', 'L', 'PIECE');

-- CreateEnum
CREATE TYPE "CanonicalUnit" AS ENUM ('G', 'ML', 'PIECE');

-- CreateEnum
CREATE TYPE "IngredientCategory" AS ENUM ('MEAT_FISH', 'DAIRY_EGGS', 'GRAINS', 'LEGUMES', 'VEGETABLES', 'FRUIT', 'NUTS_SEEDS', 'OILS_FATS', 'SPICES_CONDIMENTS', 'BAKERY', 'OTHER');

-- CreateEnum
CREATE TYPE "AllergenRelation" AS ENUM ('CONTAINS', 'MAY_CONTAIN', 'CROSS_CONTACT_RISK');

-- CreateEnum
CREATE TYPE "NutritionBasis" AS ENUM ('PER_100G', 'PER_100ML', 'PER_PIECE');

-- CreateEnum
CREATE TYPE "SupplierStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "MealCategory" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'COMPONENT');

-- CreateEnum
CREATE TYPE "RecipeVersionStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'RETIRED');

-- CreateEnum
CREATE TYPE "PortionTier" AS ENUM ('STANDARD', 'LARGE');

-- CreateEnum
CREATE TYPE "ExclusionReason" AS ENUM ('DISLIKE', 'DIET_CHOICE', 'OTHER');

-- AlterTable
ALTER TABLE "customer_profile" ADD COLUMN     "allergenPolicyAcceptedAt" TIMESTAMPTZ(3),
ADD COLUMN     "allergenPolicyVersion" VARCHAR(32);

-- CreateTable
CREATE TABLE "ingredient" (
    "id" UUID NOT NULL,
    "sku" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" "IngredientCategory" NOT NULL,
    "canonicalUnit" "CanonicalUnit" NOT NULL,
    "densityGPerMl" DECIMAL(10,4),
    "pieceWeightG" DECIMAL(10,2),
    "defaultEdibleYield" DECIMAL(8,4) NOT NULL DEFAULT 1,
    "description" VARCHAR(1000),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ingredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredient_alias" (
    "id" UUID NOT NULL,
    "ingredientId" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL DEFAULT 'sr-Latn',
    "alias" VARCHAR(120) NOT NULL,

    CONSTRAINT "ingredient_alias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allergen" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "regulatoryRef" VARCHAR(160) NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "allergen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredient_allergen" (
    "ingredientId" UUID NOT NULL,
    "allergenId" UUID NOT NULL,
    "relation" "AllergenRelation" NOT NULL,
    "evidence" VARCHAR(500),
    "verifiedAt" TIMESTAMPTZ(3),
    "verifiedById" UUID,

    CONSTRAINT "ingredient_allergen_pkey" PRIMARY KEY ("ingredientId","allergenId")
);

-- CreateTable
CREATE TABLE "nutrient_definition" (
    "code" VARCHAR(32) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "unit" VARCHAR(8) NOT NULL,
    "decimals" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "nutrient_definition_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ingredient_nutrition" (
    "id" UUID NOT NULL,
    "ingredientId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "basis" "NutritionBasis" NOT NULL,
    "source" VARCHAR(200) NOT NULL,
    "sourceReference" VARCHAR(500),
    "isEstimate" BOOLEAN NOT NULL DEFAULT true,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "ingredient_nutrition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredient_nutrient_value" (
    "nutritionId" UUID NOT NULL,
    "nutrientCode" VARCHAR(32) NOT NULL,
    "amount" DECIMAL(12,4) NOT NULL,

    CONSTRAINT "ingredient_nutrient_value_pkey" PRIMARY KEY ("nutritionId","nutrientCode")
);

-- CreateTable
CREATE TABLE "supplier" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "taxId" VARCHAR(20),
    "contactName" VARCHAR(120),
    "email" VARCHAR(254),
    "phone" VARCHAR(32),
    "leadTimeDays" INTEGER,
    "minimumOrderRsd" DECIMAL(14,2),
    "status" "SupplierStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_ingredient" (
    "id" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "ingredientId" UUID NOT NULL,
    "supplierSku" VARCHAR(60),
    "description" VARCHAR(200),
    "packQuantity" DECIMAL(14,4) NOT NULL,
    "packUnit" "MeasureUnit" NOT NULL,
    "minOrderPacks" INTEGER,
    "isPreferred" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "supplier_ingredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_price" (
    "id" UUID NOT NULL,
    "supplierIngredientId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "validFrom" TIMESTAMPTZ(3) NOT NULL,
    "validTo" TIMESTAMPTZ(3),
    "sourceDocument" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "supplier_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "packaging_sku" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "material" VARCHAR(80),
    "foodContactApproved" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "packaging_sku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "packaging_price" (
    "id" UUID NOT NULL,
    "packagingSkuId" UUID NOT NULL,
    "supplierId" UUID,
    "unitAmount" DECIMAL(14,4) NOT NULL,
    "vatRatePercent" DECIMAL(5,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'RSD',
    "validFrom" TIMESTAMPTZ(3) NOT NULL,
    "validTo" TIMESTAMPTZ(3),
    "sourceDocument" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "packaging_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(2000),
    "mealCategory" "MealCategory" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdById" UUID,

    CONSTRAINT "recipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_version" (
    "id" UUID NOT NULL,
    "recipeId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "RecipeVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "plannedServingCount" INTEGER NOT NULL,
    "yieldFactor" DECIMAL(8,4) NOT NULL DEFAULT 1,
    "prepMinutes" INTEGER,
    "equipment" VARCHAR(500),
    "storageInstructions" VARCHAR(1000),
    "reheatingInstructions" VARCHAR(1000),
    "validatedShelfLifeHours" INTEGER,
    "productionNotes" VARCHAR(2000),
    "submittedAt" TIMESTAMPTZ(3),
    "submittedById" UUID,
    "approvedAt" TIMESTAMPTZ(3),
    "approvedById" UUID,
    "approvalNote" VARCHAR(1000),
    "retiredAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdById" UUID,

    CONSTRAINT "recipe_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_ingredient" (
    "id" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "ingredientId" UUID,
    "subRecipeVersionId" UUID,
    "quantity" DECIMAL(14,4) NOT NULL,
    "unit" "MeasureUnit" NOT NULL,
    "edibleYield" DECIMAL(8,4),
    "stage" VARCHAR(60),
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(300),

    CONSTRAINT "recipe_ingredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_step" (
    "id" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "instruction" VARCHAR(2000) NOT NULL,
    "durationMinutes" INTEGER,
    "temperatureC" INTEGER,
    "qualityCheck" VARCHAR(300),

    CONSTRAINT "recipe_step_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_portion" (
    "id" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "tier" "PortionTier" NOT NULL,
    "multiplier" DECIMAL(8,4) NOT NULL,
    "finishedWeightGrams" DECIMAL(10,2),

    CONSTRAINT "recipe_portion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_packaging_requirement" (
    "id" UUID NOT NULL,
    "portionId" UUID NOT NULL,
    "packagingSkuId" UUID NOT NULL,
    "quantity" DECIMAL(10,4) NOT NULL,

    CONSTRAINT "recipe_packaging_requirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_cost_snapshot" (
    "id" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "portionId" UUID NOT NULL,
    "reason" VARCHAR(40) NOT NULL,
    "asOf" TIMESTAMPTZ(3) NOT NULL,
    "foodCost" DECIMAL(18,6) NOT NULL,
    "packagingCost" DECIMAL(18,6) NOT NULL,
    "materialCost" DECIMAL(14,2) NOT NULL,
    "breakdown" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,

    CONSTRAINT "recipe_cost_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_nutrition_snapshot" (
    "id" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "portionId" UUID NOT NULL,
    "values" JSONB NOT NULL,
    "finishedWeightGrams" DECIMAL(10,2),
    "isComplete" BOOLEAN NOT NULL,
    "isEstimate" BOOLEAN NOT NULL,
    "warnings" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_nutrition_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_allergen_snapshot" (
    "id" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "contains" VARCHAR(32)[],
    "mayContain" VARCHAR(32)[],
    "crossContact" VARCHAR(32)[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_allergen_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_allergen" (
    "userId" UUID NOT NULL,
    "allergenId" UUID NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_allergen_pkey" PRIMARY KEY ("userId","allergenId")
);

-- CreateTable
CREATE TABLE "customer_excluded_ingredient" (
    "userId" UUID NOT NULL,
    "ingredientId" UUID NOT NULL,
    "reason" "ExclusionReason" NOT NULL DEFAULT 'DISLIKE',
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_excluded_ingredient_pkey" PRIMARY KEY ("userId","ingredientId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ingredient_sku_key" ON "ingredient"("sku");

-- CreateIndex
CREATE INDEX "ingredient_name_idx" ON "ingredient"("name");

-- CreateIndex
CREATE INDEX "ingredient_alias_alias_idx" ON "ingredient_alias"("alias");

-- CreateIndex
CREATE UNIQUE INDEX "ingredient_alias_ingredientId_locale_alias_key" ON "ingredient_alias"("ingredientId", "locale", "alias");

-- CreateIndex
CREATE UNIQUE INDEX "allergen_code_key" ON "allergen"("code");

-- CreateIndex
CREATE INDEX "ingredient_allergen_allergenId_idx" ON "ingredient_allergen"("allergenId");

-- CreateIndex
CREATE UNIQUE INDEX "ingredient_nutrition_ingredientId_version_key" ON "ingredient_nutrition"("ingredientId", "version");

-- CreateIndex
CREATE INDEX "supplier_ingredient_ingredientId_idx" ON "supplier_ingredient"("ingredientId");

-- CreateIndex
CREATE INDEX "supplier_price_supplierIngredientId_validFrom_idx" ON "supplier_price"("supplierIngredientId", "validFrom");

-- CreateIndex
CREATE UNIQUE INDEX "packaging_sku_code_key" ON "packaging_sku"("code");

-- CreateIndex
CREATE INDEX "packaging_price_packagingSkuId_validFrom_idx" ON "packaging_price"("packagingSkuId", "validFrom");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_slug_key" ON "recipe"("slug");

-- CreateIndex
CREATE INDEX "recipe_version_status_idx" ON "recipe_version"("status");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_version_recipeId_version_key" ON "recipe_version"("recipeId", "version");

-- CreateIndex
CREATE INDEX "recipe_ingredient_recipeVersionId_sortOrder_idx" ON "recipe_ingredient"("recipeVersionId", "sortOrder");

-- CreateIndex
CREATE INDEX "recipe_ingredient_ingredientId_idx" ON "recipe_ingredient"("ingredientId");

-- CreateIndex
CREATE INDEX "recipe_ingredient_subRecipeVersionId_idx" ON "recipe_ingredient"("subRecipeVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_step_recipeVersionId_sequence_key" ON "recipe_step"("recipeVersionId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_portion_recipeVersionId_tier_key" ON "recipe_portion"("recipeVersionId", "tier");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_packaging_requirement_portionId_packagingSkuId_key" ON "recipe_packaging_requirement"("portionId", "packagingSkuId");

-- CreateIndex
CREATE INDEX "recipe_cost_snapshot_recipeVersionId_createdAt_idx" ON "recipe_cost_snapshot"("recipeVersionId", "createdAt");

-- CreateIndex
CREATE INDEX "recipe_nutrition_snapshot_recipeVersionId_idx" ON "recipe_nutrition_snapshot"("recipeVersionId");

-- CreateIndex
CREATE INDEX "recipe_allergen_snapshot_recipeVersionId_idx" ON "recipe_allergen_snapshot"("recipeVersionId");

-- AddForeignKey
ALTER TABLE "ingredient_alias" ADD CONSTRAINT "ingredient_alias_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_allergen" ADD CONSTRAINT "ingredient_allergen_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_allergen" ADD CONSTRAINT "ingredient_allergen_allergenId_fkey" FOREIGN KEY ("allergenId") REFERENCES "allergen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_nutrition" ADD CONSTRAINT "ingredient_nutrition_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_nutrient_value" ADD CONSTRAINT "ingredient_nutrient_value_nutritionId_fkey" FOREIGN KEY ("nutritionId") REFERENCES "ingredient_nutrition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ingredient_nutrient_value" ADD CONSTRAINT "ingredient_nutrient_value_nutrientCode_fkey" FOREIGN KEY ("nutrientCode") REFERENCES "nutrient_definition"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_ingredient" ADD CONSTRAINT "supplier_ingredient_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_ingredient" ADD CONSTRAINT "supplier_ingredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_price" ADD CONSTRAINT "supplier_price_supplierIngredientId_fkey" FOREIGN KEY ("supplierIngredientId") REFERENCES "supplier_ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packaging_price" ADD CONSTRAINT "packaging_price_packagingSkuId_fkey" FOREIGN KEY ("packagingSkuId") REFERENCES "packaging_sku"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packaging_price" ADD CONSTRAINT "packaging_price_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_version" ADD CONSTRAINT "recipe_version_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_ingredient" ADD CONSTRAINT "recipe_ingredient_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_ingredient" ADD CONSTRAINT "recipe_ingredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_ingredient" ADD CONSTRAINT "recipe_ingredient_subRecipeVersionId_fkey" FOREIGN KEY ("subRecipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_step" ADD CONSTRAINT "recipe_step_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_portion" ADD CONSTRAINT "recipe_portion_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_packaging_requirement" ADD CONSTRAINT "recipe_packaging_requirement_portionId_fkey" FOREIGN KEY ("portionId") REFERENCES "recipe_portion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_packaging_requirement" ADD CONSTRAINT "recipe_packaging_requirement_packagingSkuId_fkey" FOREIGN KEY ("packagingSkuId") REFERENCES "packaging_sku"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_cost_snapshot" ADD CONSTRAINT "recipe_cost_snapshot_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_cost_snapshot" ADD CONSTRAINT "recipe_cost_snapshot_portionId_fkey" FOREIGN KEY ("portionId") REFERENCES "recipe_portion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_nutrition_snapshot" ADD CONSTRAINT "recipe_nutrition_snapshot_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_nutrition_snapshot" ADD CONSTRAINT "recipe_nutrition_snapshot_portionId_fkey" FOREIGN KEY ("portionId") REFERENCES "recipe_portion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_allergen_snapshot" ADD CONSTRAINT "recipe_allergen_snapshot_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId") REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_allergen" ADD CONSTRAINT "customer_allergen_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_allergen" ADD CONSTRAINT "customer_allergen_allergenId_fkey" FOREIGN KEY ("allergenId") REFERENCES "allergen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_excluded_ingredient" ADD CONSTRAINT "customer_excluded_ingredient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_excluded_ingredient" ADD CONSTRAINT "customer_excluded_ingredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ─── Invariants Prisma cannot express (ADR 007) ─────────────────────────────

-- Positive quantities and sane factors.
ALTER TABLE "ingredient"
  ADD CONSTRAINT "ingredient_edible_yield_range" CHECK ("defaultEdibleYield" > 0 AND "defaultEdibleYield" <= 1),
  ADD CONSTRAINT "ingredient_density_positive" CHECK ("densityGPerMl" IS NULL OR "densityGPerMl" > 0),
  ADD CONSTRAINT "ingredient_piece_weight_positive" CHECK ("pieceWeightG" IS NULL OR "pieceWeightG" > 0);
ALTER TABLE "supplier_ingredient"
  ADD CONSTRAINT "supplier_ingredient_pack_positive" CHECK ("packQuantity" > 0);
ALTER TABLE "supplier_price"
  ADD CONSTRAINT "supplier_price_amount_non_negative" CHECK ("amount" >= 0),
  ADD CONSTRAINT "supplier_price_vat_range" CHECK ("vatRatePercent" >= 0 AND "vatRatePercent" <= 100),
  ADD CONSTRAINT "supplier_price_validity" CHECK ("validTo" IS NULL OR "validTo" > "validFrom"),
  ADD CONSTRAINT "supplier_price_rsd" CHECK ("currency" = 'RSD');
ALTER TABLE "packaging_price"
  ADD CONSTRAINT "packaging_price_amount_non_negative" CHECK ("unitAmount" >= 0),
  ADD CONSTRAINT "packaging_price_vat_range" CHECK ("vatRatePercent" >= 0 AND "vatRatePercent" <= 100),
  ADD CONSTRAINT "packaging_price_validity" CHECK ("validTo" IS NULL OR "validTo" > "validFrom"),
  ADD CONSTRAINT "packaging_price_rsd" CHECK ("currency" = 'RSD');
ALTER TABLE "ingredient_nutrient_value"
  ADD CONSTRAINT "ingredient_nutrient_value_non_negative" CHECK ("amount" >= 0);
ALTER TABLE "recipe_version"
  ADD CONSTRAINT "recipe_version_servings_positive" CHECK ("plannedServingCount" > 0),
  ADD CONSTRAINT "recipe_version_yield_positive" CHECK ("yieldFactor" > 0 AND "yieldFactor" <= 5),
  ADD CONSTRAINT "recipe_version_shelf_life_positive" CHECK ("validatedShelfLifeHours" IS NULL OR "validatedShelfLifeHours" > 0);
ALTER TABLE "recipe_ingredient"
  ADD CONSTRAINT "recipe_ingredient_one_source" CHECK (("ingredientId" IS NULL) <> ("subRecipeVersionId" IS NULL)),
  ADD CONSTRAINT "recipe_ingredient_sub_in_grams" CHECK ("subRecipeVersionId" IS NULL OR "unit" IN ('G', 'KG')),
  ADD CONSTRAINT "recipe_ingredient_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "recipe_ingredient_yield_range" CHECK ("edibleYield" IS NULL OR ("edibleYield" > 0 AND "edibleYield" <= 1)),
  ADD CONSTRAINT "recipe_ingredient_not_self" CHECK ("subRecipeVersionId" IS NULL OR "subRecipeVersionId" <> "recipeVersionId");
ALTER TABLE "recipe_portion"
  ADD CONSTRAINT "recipe_portion_multiplier_positive" CHECK ("multiplier" > 0);
ALTER TABLE "recipe_packaging_requirement"
  ADD CONSTRAINT "recipe_packaging_quantity_positive" CHECK ("quantity" > 0);

-- One preferred offer per ingredient, one current nutrition version, one approved version.
CREATE UNIQUE INDEX "supplier_ingredient_one_preferred" ON "supplier_ingredient" ("ingredientId") WHERE "isPreferred";
CREATE UNIQUE INDEX "ingredient_nutrition_one_current" ON "ingredient_nutrition" ("ingredientId") WHERE "isCurrent";
CREATE UNIQUE INDEX "recipe_version_one_approved" ON "recipe_version" ("recipeId") WHERE "status" = 'APPROVED';
-- At most one open-ended price per offer / packaging item.
CREATE UNIQUE INDEX "supplier_price_one_open" ON "supplier_price" ("supplierIngredientId") WHERE "validTo" IS NULL;
CREATE UNIQUE INDEX "packaging_price_one_open" ON "packaging_price" ("packagingSkuId") WHERE "validTo" IS NULL;

-- Prices are history: no deletes; the only allowed update closes an open price (validTo once).
CREATE FUNCTION "fp_price_history_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Price history is append-only (%).', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD."validTo" IS NOT NULL OR NEW."validTo" IS NULL
     OR (to_jsonb(NEW) - 'validTo') <> (to_jsonb(OLD) - 'validTo') THEN
    RAISE EXCEPTION 'Only closing an open price (setting validTo once) is allowed (%).', TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "supplier_price_history" BEFORE UPDATE OR DELETE ON "supplier_price"
  FOR EACH ROW EXECUTE FUNCTION "fp_price_history_guard"();
CREATE TRIGGER "packaging_price_history" BEFORE UPDATE OR DELETE ON "packaging_price"
  FOR EACH ROW EXECUTE FUNCTION "fp_price_history_guard"();

-- Snapshots are evidence: append-only.
CREATE FUNCTION "fp_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only.', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER "recipe_cost_snapshot_append_only" BEFORE UPDATE OR DELETE ON "recipe_cost_snapshot"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "recipe_nutrition_snapshot_append_only" BEFORE UPDATE OR DELETE ON "recipe_nutrition_snapshot"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();
CREATE TRIGGER "recipe_allergen_snapshot_append_only" BEFORE UPDATE OR DELETE ON "recipe_allergen_snapshot"
  FOR EACH ROW EXECUTE FUNCTION "fp_append_only"();

-- Content of a recipe version is frozen once it leaves DRAFT.
CREATE FUNCTION "fp_recipe_child_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  version_id uuid;
  version_status "RecipeVersionStatus";
BEGIN
  IF TG_TABLE_NAME = 'recipe_packaging_requirement' THEN
    SELECT p."recipeVersionId" INTO version_id FROM "recipe_portion" p
      WHERE p."id" = COALESCE(NEW."portionId", OLD."portionId");
  ELSIF TG_OP = 'DELETE' THEN
    version_id := OLD."recipeVersionId";
  ELSE
    version_id := NEW."recipeVersionId";
  END IF;
  SELECT "status" INTO version_status FROM "recipe_version" WHERE "id" = version_id;
  IF version_status IS NOT NULL AND version_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Recipe version % is % and cannot be edited.', version_id, version_status
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER "recipe_ingredient_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "recipe_ingredient"
  FOR EACH ROW EXECUTE FUNCTION "fp_recipe_child_guard"();
CREATE TRIGGER "recipe_step_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "recipe_step"
  FOR EACH ROW EXECUTE FUNCTION "fp_recipe_child_guard"();
CREATE TRIGGER "recipe_portion_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "recipe_portion"
  FOR EACH ROW EXECUTE FUNCTION "fp_recipe_child_guard"();
CREATE TRIGGER "recipe_packaging_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "recipe_packaging_requirement"
  FOR EACH ROW EXECUTE FUNCTION "fp_recipe_child_guard"();

-- Version rows: content columns frozen outside DRAFT; only status workflow columns may move,
-- along DRAFT→IN_REVIEW→(DRAFT|APPROVED), APPROVED→RETIRED. Rows are never deleted.
CREATE FUNCTION "fp_recipe_version_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  workflow_cols text[] := ARRAY['status','submittedAt','submittedById','approvedAt','approvedById',
                                'approvalNote','retiredAt','updatedAt'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" <> 'DRAFT' THEN
      RAISE EXCEPTION 'Only draft recipe versions can be deleted.' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."status" <> 'DRAFT' AND (to_jsonb(NEW) - workflow_cols) <> (to_jsonb(OLD) - workflow_cols) THEN
    RAISE EXCEPTION 'Recipe version % is % and its content cannot change.', OLD."id", OLD."status"
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW."status" <> OLD."status" AND NOT (
       (OLD."status" = 'DRAFT' AND NEW."status" = 'IN_REVIEW') OR
       (OLD."status" = 'IN_REVIEW' AND NEW."status" IN ('DRAFT', 'APPROVED')) OR
       (OLD."status" = 'APPROVED' AND NEW."status" = 'RETIRED')) THEN
    RAISE EXCEPTION 'Invalid recipe version transition % → %.', OLD."status", NEW."status"
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "recipe_version_workflow" BEFORE UPDATE OR DELETE ON "recipe_version"
  FOR EACH ROW EXECUTE FUNCTION "fp_recipe_version_guard"();
