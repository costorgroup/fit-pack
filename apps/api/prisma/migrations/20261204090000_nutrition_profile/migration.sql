-- CreateEnum
CREATE TYPE "BiologicalSex" AS ENUM ('MALE', 'FEMALE', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "DailyActivity" AS ENUM ('SEDENTARY', 'LIGHT', 'ACTIVE', 'VERY_ACTIVE');

-- CreateEnum
CREATE TYPE "TrainingType" AS ENUM ('NONE', 'STRENGTH', 'CARDIO', 'MIXED', 'ENDURANCE', 'TEAM_SPORTS');

-- CreateEnum
CREATE TYPE "NutritionGoal" AS ENUM ('LOSE', 'MAINTAIN', 'GAIN');

-- CreateEnum
CREATE TYPE "MeasurementSource" AS ENUM ('ONBOARDING', 'PROFILE', 'REMINDER');

-- CreateTable
CREATE TABLE "nutrition_profile" (
    "userId" UUID NOT NULL,
    "sex" "BiologicalSex" NOT NULL,
    "birthDate" DATE NOT NULL,
    "heightCm" DECIMAL(5,1) NOT NULL,
    "dailyActivity" "DailyActivity" NOT NULL,
    "trainingDaysPerWeek" INTEGER NOT NULL,
    "trainingType" "TrainingType" NOT NULL,
    "goal" "NutritionGoal" NOT NULL,
    "pregnantOrBreastfeeding" BOOLEAN NOT NULL DEFAULT false,
    "consentVersion" VARCHAR(20) NOT NULL,
    "consentedAt" TIMESTAMPTZ(3) NOT NULL,
    "reminderWeeks" INTEGER,
    "reminderSnoozedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "nutrition_profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "body_measurement" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "measuredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "weightKg" DECIMAL(5,1) NOT NULL,
    "heightCm" DECIMAL(5,1),
    "source" "MeasurementSource" NOT NULL,

    CONSTRAINT "body_measurement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "body_measurement_userId_measuredAt_idx" ON "body_measurement"("userId", "measuredAt");

-- AddForeignKey
ALTER TABLE "nutrition_profile" ADD CONSTRAINT "nutrition_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "body_measurement" ADD CONSTRAINT "body_measurement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

