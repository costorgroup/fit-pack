-- ADR 025: a menu is a rotation of N days that repeats; a menu option can combine several
-- recipes; a meal selection has one row per recipe of the chosen option (`component`).
-- Existing date-based cycles become rotations of the same length, with the same start and end,
-- so every date keeps exactly the meals it had.

-- Conversion touches frozen (published) menus: guards are off only inside this migration.
ALTER TABLE "menu_cycle" DISABLE TRIGGER "menu_cycle_workflow";
ALTER TABLE "menu_day" DISABLE TRIGGER "menu_day_frozen";
ALTER TABLE "menu_option" DISABLE TRIGGER "menu_option_frozen";

-- ── Cycles become rotations ──────────────────────────────────────────────────
ALTER TABLE "menu_cycle" ADD COLUMN "lengthDays" INTEGER NOT NULL DEFAULT 1;
UPDATE "menu_cycle" SET "lengthDays" = ("endDate" - "startDate") + 1;
ALTER TABLE "menu_cycle" ALTER COLUMN "startDate" DROP NOT NULL, ALTER COLUMN "endDate" DROP NOT NULL;
ALTER TABLE "menu_cycle" ADD CONSTRAINT "menu_cycle_length_positive" CHECK ("lengthDays" BETWEEN 1 AND 366);
ALTER TABLE "menu_cycle" ADD CONSTRAINT "menu_cycle_published_dated"
  CHECK ("status" = 'DRAFT' OR "startDate" IS NOT NULL);
ALTER TABLE "menu_cycle" ADD CONSTRAINT "menu_cycle_end_after_start"
  CHECK ("endDate" IS NULL OR ("startDate" IS NOT NULL AND "endDate" >= "startDate"));

-- ── Days are rotation days 1 … N ─────────────────────────────────────────────
ALTER TABLE "menu_day" ADD COLUMN "dayIndex" INTEGER;
UPDATE "menu_day" d SET "dayIndex" = (d."localDate" - c."startDate") + 1
  FROM "menu_cycle" c WHERE c."id" = d."menuCycleId";
ALTER TABLE "menu_day" ALTER COLUMN "dayIndex" SET NOT NULL;
DROP INDEX "menu_day_localDate_kitchenId_idx";
DROP INDEX "menu_day_menuCycleId_localDate_key";
ALTER TABLE "menu_day" DROP COLUMN "localDate";
CREATE UNIQUE INDEX "menu_day_menuCycleId_dayIndex_key" ON "menu_day"("menuCycleId", "dayIndex");
ALTER TABLE "menu_day" ADD CONSTRAINT "menu_day_index_positive" CHECK ("dayIndex" >= 1);

-- ── Options hold one or more recipes ─────────────────────────────────────────
CREATE TABLE "menu_option_item" (
    "id" UUID NOT NULL,
    "menuOptionId" UUID NOT NULL,
    "recipeVersionId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "menu_option_item_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "menu_option_item_recipeVersionId_idx" ON "menu_option_item"("recipeVersionId");
CREATE UNIQUE INDEX "menu_option_item_menuOptionId_recipeVersionId_key"
  ON "menu_option_item"("menuOptionId", "recipeVersionId");
ALTER TABLE "menu_option_item" ADD CONSTRAINT "menu_option_item_menuOptionId_fkey" FOREIGN KEY ("menuOptionId")
  REFERENCES "menu_option"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "menu_option_item" ADD CONSTRAINT "menu_option_item_recipeVersionId_fkey" FOREIGN KEY ("recipeVersionId")
  REFERENCES "recipe_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "menu_option_item" ("id", "menuOptionId", "recipeVersionId", "sortOrder")
SELECT gen_random_uuid(), o."id", o."recipeVersionId", 0 FROM "menu_option" o;

DROP TRIGGER "menu_option_recipe_approved" ON "menu_option";
ALTER TABLE "menu_option" DROP CONSTRAINT "menu_option_recipeVersionId_fkey";
DROP INDEX "menu_option_menuDayId_mealSlotId_recipeVersionId_key";
DROP INDEX "menu_option_recipeVersionId_idx";
ALTER TABLE "menu_option" DROP COLUMN "recipeVersionId", ADD COLUMN "name" VARCHAR(160);
CREATE INDEX "menu_option_menuDayId_mealSlotId_idx" ON "menu_option"("menuDayId", "mealSlotId");

-- A recipe enters a menu only as an approved version (was on menu_option).
CREATE OR REPLACE FUNCTION "fp_menu_option_recipe_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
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
CREATE TRIGGER "menu_option_item_recipe_approved" BEFORE INSERT OR UPDATE OF "recipeVersionId" ON "menu_option_item"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_option_recipe_guard"();

-- Published or archived rotations stay frozen, now including option items.
CREATE OR REPLACE FUNCTION "fp_menu_child_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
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
CREATE TRIGGER "menu_option_item_frozen" BEFORE INSERT OR UPDATE OR DELETE ON "menu_option_item"
  FOR EACH ROW EXECUTE FUNCTION "fp_menu_child_guard"();

-- A published rotation may only be closed earlier (a successor takes over at its start).
CREATE OR REPLACE FUNCTION "fp_menu_cycle_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  workflow_cols text[] := ARRAY['status','publishedAt','publishedById','archivedAt','updatedAt','endDate'];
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
  IF OLD."status" <> 'DRAFT' AND NEW."endDate" IS DISTINCT FROM OLD."endDate"
     AND (NEW."endDate" IS NULL OR (OLD."endDate" IS NOT NULL AND NEW."endDate" > OLD."endDate")) THEN
    RAISE EXCEPTION 'A published menu can only end earlier, never later or open again.' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW."status" <> OLD."status" AND NOT (
       (OLD."status" = 'DRAFT' AND NEW."status" IN ('PUBLISHED', 'ARCHIVED')) OR
       (OLD."status" = 'PUBLISHED' AND NEW."status" = 'ARCHIVED')) THEN
    RAISE EXCEPTION 'Invalid menu cycle transition % → %.', OLD."status", NEW."status" USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;

ALTER TABLE "menu_cycle" ENABLE TRIGGER "menu_cycle_workflow";
ALTER TABLE "menu_day" ENABLE TRIGGER "menu_day_frozen";
ALTER TABLE "menu_option" ENABLE TRIGGER "menu_option_frozen";

-- ── Meal selections: one row per recipe of the chosen option ─────────────────
ALTER TABLE "meal_selection" ADD COLUMN "component" INTEGER NOT NULL DEFAULT 0;
DROP INDEX "meal_selection_consumptionDayId_mealSlotId_key";
CREATE UNIQUE INDEX "meal_selection_consumptionDayId_mealSlotId_component_key"
  ON "meal_selection"("consumptionDayId", "mealSlotId", "component");
ALTER TABLE "meal_selection" ADD CONSTRAINT "meal_selection_component_range" CHECK ("component" BETWEEN 0 AND 7);
