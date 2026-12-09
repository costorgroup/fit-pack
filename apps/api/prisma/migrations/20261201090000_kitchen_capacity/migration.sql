-- AlterTable
ALTER TABLE "kitchen" ADD COLUMN     "dailyCapacityPortions" INTEGER;


ALTER TABLE "kitchen"
  ADD CONSTRAINT "kitchen_capacity" CHECK ("dailyCapacityPortions" IS NULL OR "dailyCapacityPortions" > 0);
