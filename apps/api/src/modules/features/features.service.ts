import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FEATURE_KEYS, FEATURE_SWITCHES, isFeatureKey, type TFeatureKey } from './catalog.js';
import type { FeatureSwitchDto, UpdateFeatureSwitchDto } from './features.dto.js';

/** Admin-switchable technical features (ADR 033); read on every use, so changes apply at once. */
@Injectable()
export class FeaturesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async isEnabled(key: TFeatureKey): Promise<boolean> {
    const row = await this.prisma.featureSwitch.findUnique({ where: { key } });
    return row?.isEnabled ?? FEATURE_SWITCHES[key].defaultEnabled;
  }

  async list(): Promise<FeatureSwitchDto[]> {
    const rows = await this.prisma.featureSwitch.findMany({ where: { key: { in: FEATURE_KEYS } } });
    const byKey = new Map(rows.map((r) => [r.key, r]));
    return FEATURE_KEYS.map((key) => {
      const row = byKey.get(key);
      const feature = FEATURE_SWITCHES[key];
      return {
        key,
        label: feature.label,
        description: feature.description,
        isEnabled: row?.isEnabled ?? feature.defaultEnabled,
        defaultEnabled: feature.defaultEnabled,
        updatedAt: row?.updatedAt.toISOString() ?? null,
      };
    });
  }

  async update(
    key: string,
    dto: UpdateFeatureSwitchDto,
    actorId: string,
    req: Request,
  ): Promise<FeatureSwitchDto[]> {
    if (!isFeatureKey(key)) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.featureSwitch.findUnique({ where: { key } });
      await tx.featureSwitch.upsert({
        where: { key },
        create: { key, isEnabled: dto.isEnabled, updatedById: actorId },
        update: { isEnabled: dto.isEnabled, updatedById: actorId },
      });
      await this.audit.record(
        {
          action: 'settings.feature.update',
          entityType: 'FeatureSwitch',
          entityId: key,
          actorUserId: actorId,
          before: { isEnabled: before?.isEnabled ?? FEATURE_SWITCHES[key].defaultEnabled },
          after: { isEnabled: dto.isEnabled },
          reason: dto.reason,
          request: req,
        },
        tx,
      );
    });
    return this.list();
  }
}
