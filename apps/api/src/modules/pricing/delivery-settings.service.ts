import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  DeliverySettingsDto,
  SaveModeSettingDto,
  SavePeriodDto,
  SaveWindowDto,
  ServiceAreaDto,
} from './dto/pricing.dto.js';
import { MODE_LABELS, MODE_ORDER, windowLabel } from './labels.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
type TMode = (typeof MODE_ORDER)[number];

/** Delivery modes, periods and two-hour windows per service area — data, not code (§11). */
@Injectable()
export class DeliverySettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async serviceAreas(): Promise<ServiceAreaDto[]> {
    const rows = await this.prisma.serviceArea.findMany({
      include: { city: true },
      orderBy: [{ city: { name: 'asc' } }, { name: 'asc' }],
    });
    return rows.map((a) => ({
      id: a.id,
      name: a.name,
      cityId: a.cityId,
      cityName: a.city.name,
      status: a.status,
    }));
  }

  async get(serviceAreaId: string): Promise<DeliverySettingsDto> {
    const area = (await this.serviceAreas()).find((a) => a.id === serviceAreaId);
    if (!area) throw notFound();
    const [modes, periods] = await Promise.all([
      this.prisma.deliveryModeSetting.findMany({ where: { serviceAreaId } }),
      this.prisma.deliveryPeriod.findMany({
        // Periods of modes no longer offered (per-meal delivery, ADR 026) stay as history only.
        where: { serviceAreaId, mode: { in: [...MODE_ORDER] } },
        include: {
          slots: { include: { mealSlot: true } },
          windows: { orderBy: [{ dayOffset: 'asc' }, { startMinute: 'asc' }] },
        },
        orderBy: [{ mode: 'asc' }, { sortOrder: 'asc' }],
      }),
    ]);
    return {
      serviceArea: area,
      modes: MODE_ORDER.map((mode) => {
        const m = modes.find((x) => x.mode === mode);
        return {
          mode,
          label: MODE_LABELS[mode],
          configured: !!m,
          isEnabled: m?.isEnabled ?? false,
          minHoldingHours: m?.minHoldingHours ?? 0,
          orderLeadHours: m?.orderLeadHours ?? 0,
          description: m?.description ?? '',
          storageNote: m?.storageNote ?? '',
        };
      }),
      periods: periods.map((p) => {
        const slots = [...p.slots].sort((a, b) => a.mealSlot.sortOrder - b.mealSlot.sortOrder);
        return {
          id: p.id,
          mode: p.mode,
          code: p.code,
          name: p.name,
          sortOrder: p.sortOrder,
          slotIds: slots.map((s) => s.mealSlotId),
          slotLabels: slots.map((s) => s.mealSlot.label),
          windows: p.windows.map((w) => ({
            id: w.id,
            startMinute: w.startMinute,
            endMinute: w.endMinute,
            label: windowLabel(w),
            dayOffset: w.dayOffset,
            weekdays: w.weekdays,
            maxStops: w.maxStops,
            isActive: w.isActive,
          })),
        };
      }),
    };
  }

  async saveMode(
    serviceAreaId: string,
    mode: TMode,
    dto: SaveModeSettingDto,
    actorId: string,
    req: Request,
  ) {
    if (!(await this.prisma.serviceArea.findUnique({ where: { id: serviceAreaId } })))
      throw notFound();
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.deliveryModeSetting.findUnique({
        where: { serviceAreaId_mode: { serviceAreaId, mode } },
      });
      await tx.deliveryModeSetting.upsert({
        where: { serviceAreaId_mode: { serviceAreaId, mode } },
        create: { serviceAreaId, mode, ...dto },
        update: dto,
      });
      await this.audit.record(
        {
          action: 'delivery.mode.save',
          entityType: 'ServiceArea',
          entityId: serviceAreaId,
          actorUserId: actorId,
          before,
          after: { mode, ...dto },
          request: req,
        },
        tx,
      );
    });
    return this.get(serviceAreaId);
  }

  async savePeriod(
    serviceAreaId: string,
    id: string | null,
    dto: SavePeriodDto,
    actorId: string,
    req: Request,
  ) {
    const slots = [...new Set(dto.slotIds)];
    if ((await this.prisma.mealSlot.count({ where: { id: { in: slots } } })) !== slots.length)
      throw notFound();
    try {
      await this.prisma.$transaction(async (tx) => {
        const before = id ? await tx.deliveryPeriod.findUnique({ where: { id } }) : null;
        if (id && (!before || before.serviceAreaId !== serviceAreaId)) throw notFound();
        if (before && before.mode !== dto.mode) {
          throw new AppException(
            'CONFLICT',
            HttpStatus.CONFLICT,
            'Način dostave perioda se ne menja.',
          );
        }
        // A meal slot travels in exactly one period per mode.
        const clash = await tx.deliveryPeriodSlot.findFirst({
          where: {
            mealSlotId: { in: slots },
            deliveryPeriod: { serviceAreaId, mode: dto.mode, ...(id ? { id: { not: id } } : {}) },
          },
          include: { mealSlot: true, deliveryPeriod: true },
        });
        if (clash) {
          throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
            slotIds: [`${clash.mealSlot.label} već ide u periodu „${clash.deliveryPeriod.name}”.`],
          });
        }
        const data = { code: dto.code, name: dto.name.trim(), sortOrder: dto.sortOrder };
        const saved = id
          ? await tx.deliveryPeriod.update({ where: { id }, data })
          : await tx.deliveryPeriod.create({ data: { ...data, serviceAreaId, mode: dto.mode } });
        await tx.deliveryPeriodSlot.deleteMany({ where: { deliveryPeriodId: saved.id } });
        await tx.deliveryPeriodSlot.createMany({
          data: slots.map((mealSlotId) => ({ deliveryPeriodId: saved.id, mealSlotId })),
        });
        await this.audit.record(
          {
            action: id ? 'delivery.period.update' : 'delivery.period.create',
            entityType: 'ServiceArea',
            entityId: serviceAreaId,
            actorUserId: actorId,
            before,
            after: dto,
            request: req,
          },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Period sa ovom šifrom postoji.');
      }
      throw error;
    }
    return this.get(serviceAreaId);
  }

  async saveWindow(id: string | null, dto: SaveWindowDto, actorId: string, req: Request) {
    if (dto.endMinute - dto.startMinute < 60 || dto.endMinute - dto.startMinute > 240) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        endMinute: ['Termin traje od 1 do 4 sata (uobičajeno 2 sata).'],
      });
    }
    const period = await this.prisma.deliveryPeriod.findUnique({
      where: { id: dto.deliveryPeriodId },
    });
    if (!period) throw notFound();
    const before = id
      ? await this.prisma.deliveryWindowTemplate.findUnique({ where: { id } })
      : null;
    if (id && (!before || before.deliveryPeriodId !== period.id)) throw notFound();
    const data = {
      startMinute: dto.startMinute,
      endMinute: dto.endMinute,
      dayOffset: dto.dayOffset,
      weekdays: [...new Set(dto.weekdays)].sort((a, b) => a - b),
      maxStops: dto.maxStops,
      isActive: dto.isActive,
    };
    await this.prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.deliveryWindowTemplate.update({ where: { id }, data })
        : await tx.deliveryWindowTemplate.create({
            data: { ...data, deliveryPeriodId: period.id },
          });
      await this.audit.record(
        {
          action: id ? 'delivery.window.update' : 'delivery.window.create',
          entityType: 'DeliveryWindowTemplate',
          entityId: saved.id,
          actorUserId: actorId,
          before,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(period.serviceAreaId);
  }
}
