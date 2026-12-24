import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import { fromDbDate, localDateOf, toDbDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { fitLevels } from './calc/levels.js';
import { ageOn, estimateTargets, type TGoal, type TSex } from './calc/targets.js';
import {
  type AddMeasurementDto,
  NUTRITION_CONSENT_VERSION,
  type NutritionDto,
  type NutritionRecommendationDto,
  type NutritionReminderDto,
  type SaveNutritionProfileDto,
} from './dto/nutrition.dto.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });

/**
 * Body data, estimated daily targets and weight history (ADR 018). Only ever read for the
 * signed-in customer; the audit log records that something changed, never the values.
 */
@Injectable()
export class NutritionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async get(userId: string): Promise<NutritionDto> {
    const [profile, measurements] = await Promise.all([
      this.prisma.nutritionProfile.findUnique({ where: { userId } }),
      this.prisma.bodyMeasurement.findMany({
        where: { userId },
        orderBy: { measuredAt: 'desc' },
        take: 104,
      }),
    ]);
    const now = this.clock.now();
    const latest = measurements[0] ?? null;
    if (!profile) {
      return {
        profile: null,
        targetsStatus: 'NO_PROFILE',
        targets: null,
        latestWeightKg: latest?.weightKg.toString() ?? null,
        measurements: [],
        reminderDue: false,
        consentVersion: NUTRITION_CONSENT_VERSION,
        consentOutdated: false,
      };
    }
    const birthDate = fromDbDate(profile.birthDate);
    const ageYears = ageOn(birthDate, localDateOf(now));
    const targets = latest
      ? estimateTargets({
          sex: profile.sex,
          ageYears,
          heightCm: Number(profile.heightCm),
          weightKg: Number(latest.weightKg),
          dailyActivity: profile.dailyActivity,
          trainingDaysPerWeek: profile.trainingDaysPerWeek,
          trainingType: profile.trainingType,
          goal: profile.goal,
          pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
        })
      : null;
    const interval = profile.reminderWeeks ? profile.reminderWeeks * WEEK_MS : null;
    const reminderDue =
      interval !== null &&
      !!latest &&
      now.getTime() - latest.measuredAt.getTime() >= interval &&
      (!profile.reminderSnoozedAt ||
        now.getTime() - profile.reminderSnoozedAt.getTime() >= interval);
    return {
      profile: {
        sex: profile.sex,
        birthDate,
        heightCm: profile.heightCm.toString(),
        dailyActivity: profile.dailyActivity,
        trainingDaysPerWeek: profile.trainingDaysPerWeek,
        trainingType: profile.trainingType,
        goal: profile.goal,
        pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
        reminderWeeks: profile.reminderWeeks,
        consentedAt: profile.consentedAt.toISOString(),
        updatedAt: profile.updatedAt.toISOString(),
      },
      targetsStatus: targets?.status ?? 'NO_PROFILE',
      targets: targets?.status === 'OK' ? { ageYears, ...targets } : null,
      latestWeightKg: latest?.weightKg.toString() ?? null,
      measurements: measurements.map((m) => ({
        id: m.id,
        measuredAt: m.measuredAt.toISOString(),
        weightKg: m.weightKg.toString(),
        heightCm: m.heightCm?.toString() ?? null,
        source: m.source,
      })),
      reminderDue,
      consentVersion: NUTRITION_CONSENT_VERSION,
      consentOutdated: profile.consentVersion !== NUTRITION_CONSENT_VERSION,
    };
  }

  async save(userId: string, dto: SaveNutritionProfileDto, req: Request): Promise<NutritionDto> {
    if (!dto.consent)
      throw invalid('consent', 'Potrebna je saglasnost za čuvanje podataka o telu.');
    const now = this.clock.now();
    const age = ageOn(dto.birthDate, localDateOf(now));
    if (Number.isNaN(age) || age < 14 || age > 110)
      throw invalid('birthDate', 'Proverite datum rođenja.');
    const before = await this.prisma.nutritionProfile.findUnique({ where: { userId } });
    const latest = await this.prisma.bodyMeasurement.findFirst({
      where: { userId },
      orderBy: { measuredAt: 'desc' },
    });
    const pregnancy = dto.sex === 'MALE' ? false : dto.pregnantOrBreastfeeding;
    const data = {
      sex: dto.sex,
      birthDate: toDbDate(dto.birthDate),
      heightCm: dto.heightCm.toFixed(1),
      dailyActivity: dto.dailyActivity,
      trainingDaysPerWeek: dto.trainingType === 'NONE' ? 0 : dto.trainingDaysPerWeek,
      trainingType: dto.trainingDaysPerWeek === 0 ? ('NONE' as const) : dto.trainingType,
      goal: dto.goal,
      pregnantOrBreastfeeding: pregnancy,
      consentVersion: NUTRITION_CONSENT_VERSION,
      consentedAt: now,
      ...(dto.reminderWeeks !== undefined ? { reminderWeeks: dto.reminderWeeks } : {}),
    };
    const heightChanged = !before || Number(before.heightCm) !== dto.heightCm;
    await this.prisma.$transaction(async (tx) => {
      await tx.nutritionProfile.upsert({
        where: { userId },
        create: { userId, reminderWeeks: dto.reminderWeeks ?? null, ...data },
        update: data,
      });
      if (!latest || Number(latest.weightKg) !== dto.weightKg || heightChanged) {
        await tx.bodyMeasurement.create({
          data: {
            userId,
            weightKg: dto.weightKg.toFixed(1),
            heightCm: heightChanged ? dto.heightCm.toFixed(1) : null,
            source: dto.source ?? 'PROFILE',
            measuredAt: now,
          },
        });
      }
      await this.audit.record(
        {
          action: before ? 'nutrition.profile.update' : 'nutrition.profile.create',
          entityType: 'User',
          entityId: userId,
          actorUserId: userId,
          // Health-related data stays out of the audit log: only that consent was given.
          after: { consentVersion: NUTRITION_CONSENT_VERSION },
          request: req,
        },
        tx,
      );
    });
    return this.get(userId);
  }

  async addMeasurement(userId: string, dto: AddMeasurementDto): Promise<NutritionDto> {
    const profile = await this.prisma.nutritionProfile.findUnique({ where: { userId } });
    if (!profile) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const now = this.clock.now();
    await this.prisma.$transaction(async (tx) => {
      await tx.bodyMeasurement.create({
        data: {
          userId,
          weightKg: dto.weightKg.toFixed(1),
          heightCm: dto.heightCm ? dto.heightCm.toFixed(1) : null,
          source: dto.fromReminder ? 'REMINDER' : 'PROFILE',
          measuredAt: now,
        },
      });
      await tx.nutritionProfile.update({
        where: { userId },
        data: {
          reminderSnoozedAt: null,
          ...(dto.heightCm ? { heightCm: dto.heightCm.toFixed(1) } : {}),
        },
      });
    });
    return this.get(userId);
  }

  async setReminder(userId: string, dto: NutritionReminderDto): Promise<NutritionDto> {
    const profile = await this.prisma.nutritionProfile.findUnique({ where: { userId } });
    if (!profile) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    await this.prisma.nutritionProfile.update({
      where: { userId },
      data: {
        ...(dto.reminderWeeks !== undefined ? { reminderWeeks: dto.reminderWeeks } : {}),
        ...(dto.snooze ? { reminderSnoozedAt: this.clock.now() } : {}),
      },
    });
    return this.get(userId);
  }

  /** Withdraws consent: the profile and every measurement are deleted. */
  async remove(userId: string, req: Request): Promise<NutritionDto> {
    await this.prisma.$transaction(async (tx) => {
      await tx.bodyMeasurement.deleteMany({ where: { userId } });
      await tx.nutritionProfile.deleteMany({ where: { userId } });
      await this.audit.record(
        {
          action: 'nutrition.profile.delete',
          entityType: 'User',
          entityId: userId,
          actorUserId: userId,
          request: req,
        },
        tx,
      );
    });
    return this.get(userId);
  }

  /** What each calorie level does for this person, and the one that fits their goal. */
  async recommendation(userId: string): Promise<NutritionRecommendationDto> {
    const nutrition = await this.get(userId);
    if (!nutrition.targets || !nutrition.profile) {
      return {
        available: false,
        message:
          nutrition.targetsStatus === 'UNDER_18'
            ? 'Preporuku kalorija dajemo samo punoletnim osobama.'
            : 'Unesite podatke o sebi da bismo predložili paket.',
        targetKcal: null,
        maintenanceKcal: null,
        levels: [],
        recommendedTier: null,
      };
    }
    const fit = fitLevels(nutrition.profile.sex as TSex, {
      ...nutrition.targets,
      status: 'OK',
      appliedGoal: nutrition.targets.appliedGoal as TGoal,
    });
    return {
      available: true,
      message: null,
      targetKcal: nutrition.targets.targetKcal,
      maintenanceKcal: nutrition.targets.maintenanceKcal,
      levels: fit.levels,
      recommendedTier: fit.recommended,
    };
  }
}
