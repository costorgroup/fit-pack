import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';
import { CALORIE_TIERS } from '../../catalog/calc/calorie-levels.js';

export const SEXES = ['MALE', 'FEMALE', 'UNSPECIFIED'] as const;
export const DAILY_ACTIVITIES = ['SEDENTARY', 'LIGHT', 'ACTIVE', 'VERY_ACTIVE'] as const;
export const TRAINING_TYPES = [
  'NONE',
  'STRENGTH',
  'CARDIO',
  'MIXED',
  'ENDURANCE',
  'TEAM_SPORTS',
] as const;
export const GOALS = ['LOSE', 'MAINTAIN', 'GAIN'] as const;
export const REMINDER_WEEKS = [2, 4, 8] as const;
/** Bump when the consent text changes; older consents are asked again. */
export const NUTRITION_CONSENT_VERSION = '2026-11-26';

export class SaveNutritionProfileDto {
  @IsIn(SEXES) @ApiProperty({ enum: SEXES }) sex: (typeof SEXES)[number];
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @ApiProperty({ example: '1994-05-17', description: 'Local date' })
  birthDate: string;
  @IsNumber({ maxDecimalPlaces: 1 }) @Min(120) @Max(230) @ApiProperty() heightCm: number;
  @IsNumber({ maxDecimalPlaces: 1 }) @Min(35) @Max(300) @ApiProperty() weightKg: number;
  @IsIn(DAILY_ACTIVITIES)
  @ApiProperty({ enum: DAILY_ACTIVITIES })
  dailyActivity: (typeof DAILY_ACTIVITIES)[number];
  @IsInt() @Min(0) @Max(7) @ApiProperty() trainingDaysPerWeek: number;
  @IsIn(TRAINING_TYPES)
  @ApiProperty({ enum: TRAINING_TYPES })
  trainingType: (typeof TRAINING_TYPES)[number];
  @IsIn(GOALS) @ApiProperty({ enum: GOALS }) goal: (typeof GOALS)[number];
  @IsBoolean() @ApiProperty() pregnantOrBreastfeeding: boolean;
  @IsBoolean()
  @ApiProperty({ description: 'Explicit consent to store and use body data for targets' })
  consent: boolean;
  @IsOptional()
  @IsIn([...REMINDER_WEEKS, null])
  @ApiPropertyOptional({ type: Number, nullable: true, enum: REMINDER_WEEKS })
  reminderWeeks?: (typeof REMINDER_WEEKS)[number] | null;
  @IsOptional()
  @IsIn(['ONBOARDING', 'PROFILE'])
  @ApiPropertyOptional({ enum: ['ONBOARDING', 'PROFILE'] })
  source?: 'ONBOARDING' | 'PROFILE';
}

export class AddMeasurementDto {
  @IsNumber({ maxDecimalPlaces: 1 }) @Min(35) @Max(300) @ApiProperty() weightKg: number;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(120)
  @Max(230)
  @ApiPropertyOptional()
  heightCm?: number;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() fromReminder?: boolean;
}

export class NutritionReminderDto {
  @IsOptional()
  @IsIn([...REMINDER_WEEKS, null])
  @ApiPropertyOptional({ type: Number, nullable: true, enum: REMINDER_WEEKS })
  reminderWeeks?: (typeof REMINDER_WEEKS)[number] | null;
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ description: '"Nothing changed": ask again after the interval' })
  snooze?: boolean;
}

export class NutritionProfileDto {
  @ApiProperty({ enum: SEXES }) sex: string;
  @ApiProperty() birthDate: string;
  @ApiProperty() heightCm: string;
  @ApiProperty({ enum: DAILY_ACTIVITIES }) dailyActivity: string;
  @ApiProperty() trainingDaysPerWeek: number;
  @ApiProperty({ enum: TRAINING_TYPES }) trainingType: string;
  @ApiProperty({ enum: GOALS }) goal: string;
  @ApiProperty() pregnantOrBreastfeeding: boolean;
  @ApiProperty({ type: Number, nullable: true }) reminderWeeks: number | null;
  @ApiProperty() consentedAt: string;
  @ApiProperty() updatedAt: string;
}

export class NutritionTargetsDto {
  @ApiProperty() ageYears: number;
  @ApiProperty() bmrKcal: number;
  @ApiProperty() maintenanceKcal: number;
  @ApiProperty() targetKcal: number;
  @ApiProperty() proteinG: number;
  @ApiProperty() fatG: number;
  @ApiProperty() carbsG: number;
  @ApiProperty({ enum: GOALS }) appliedGoal: string;
  @ApiProperty({ description: 'False when no calorie deficit is advised' })
  deficitAdvised: boolean;
  @ApiProperty({ type: [String] }) notes: string[];
}

export class BodyMeasurementDto {
  @ApiProperty() id: string;
  @ApiProperty() measuredAt: string;
  @ApiProperty() weightKg: string;
  @ApiProperty({ type: String, nullable: true }) heightCm: string | null;
  @ApiProperty({ enum: ['ONBOARDING', 'PROFILE', 'REMINDER'] }) source: string;
}

export class NutritionDto {
  @ApiProperty({ type: NutritionProfileDto, nullable: true }) profile: NutritionProfileDto | null;
  @ApiProperty({ enum: ['OK', 'UNDER_18', 'NO_PROFILE'] }) targetsStatus: string;
  @ApiProperty({ type: NutritionTargetsDto, nullable: true }) targets: NutritionTargetsDto | null;
  @ApiProperty({ type: String, nullable: true }) latestWeightKg: string | null;
  @ApiProperty({ type: [BodyMeasurementDto], description: 'Newest first (up to 104)' })
  measurements: BodyMeasurementDto[];
  @ApiProperty({ description: 'Time to ask whether weight/height changed' }) reminderDue: boolean;
  @ApiProperty() consentVersion: string;
  @ApiProperty({ description: 'Stored consent is older than the current text' })
  consentOutdated: boolean;
}

export class LevelFitDto {
  @ApiProperty({ enum: CALORIE_TIERS }) portionTier: (typeof CALORIE_TIERS)[number];
  @ApiProperty() kcal: number;
  @ApiProperty({ enum: ['LOSE', 'MAINTAIN', 'GAIN'], description: 'Effect on body weight' })
  effect: 'LOSE' | 'MAINTAIN' | 'GAIN';
  @ApiProperty({ description: 'Compared with maintenance, e.g. -15 = 15% less' })
  differencePercent: number;
  @ApiProperty({ description: 'Below the safe minimum, or a deficit where none is advised' })
  notAdvised: boolean;
}

export class NutritionRecommendationDto {
  @ApiProperty() available: boolean;
  @ApiProperty({ type: String, nullable: true }) message: string | null;
  @ApiProperty({ type: Number, nullable: true }) targetKcal: number | null;
  @ApiProperty({ type: Number, nullable: true }) maintenanceKcal: number | null;
  @ApiProperty({ type: [LevelFitDto], description: 'Every calorie level for this person' })
  levels: LevelFitDto[];
  @ApiProperty({ enum: CALORIE_TIERS, nullable: true, type: String })
  recommendedTier: (typeof CALORIE_TIERS)[number] | null;
}
