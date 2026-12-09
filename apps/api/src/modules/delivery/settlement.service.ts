import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import { fromDbDate, toDbDate, type TLocalDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { DispatchService } from './dispatch.service.js';
import { shiftView } from './driver.service.js';
import type {
  CashShiftDto,
  DeliveryExceptionDto,
  ReconcileCashDto,
  ResolveExceptionDto,
} from './dto/delivery.dto.js';
import { addressLabel, type TAddressSnapshot } from './view.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const conflict = (message: string) => new AppException('CONFLICT', HttpStatus.CONFLICT, message);

/**
 * Cash reconciliation and delivery exceptions (spec §13.3, §15.6, ADR 012): expected cash is
 * the sum of recorded collections; finance counts the remitted cash, any difference needs a
 * note and the shift locks. Failed boxes are reattempted only while within use-by, otherwise
 * discarded — compensation is a separate finance decision.
 */
@Injectable()
export class SettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly dispatch: DispatchService,
    private readonly clock: Clock,
  ) {}

  async shifts(kitchenId: string, date: TLocalDate): Promise<CashShiftDto[]> {
    const drivers = new Set<string>();
    const routes = await this.prisma.deliveryRoute.findMany({
      where: {
        kitchenId,
        dispatchDate: toDbDate(date),
        driverUserId: { not: null },
        status: { not: 'CANCELLED' },
      },
      select: { driverUserId: true },
    });
    for (const r of routes) drivers.add(r.driverUserId!);
    const shifts = await this.prisma.driverCashShift.findMany({
      where: { shiftDate: toDbDate(date) },
    });
    for (const s of shifts) drivers.add(s.driverUserId);
    const out: CashShiftDto[] = [];
    for (const id of [...drivers].sort()) out.push(await shiftView(this.prisma, id, date));
    return out;
  }

  async reconcile(shiftId: string, dto: ReconcileCashDto, actorId: string, req: Request) {
    const shift = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "driver_cash_shift" WHERE "id" = ${shiftId}::uuid FOR UPDATE`;
      const row = await tx.driverCashShift.findUnique({
        where: { id: shiftId },
        include: { collections: true },
      });
      if (!row) throw notFound();
      if (row.status === 'RECONCILED') throw conflict('Smena je već usaglašena i zaključana.');
      if (row.status !== 'SUBMITTED') throw conflict('Vozač još nije predao gotovinu.');
      const expected = row.collections.reduce((acc, c) => acc.plus(dec(c.amount)), dec(0));
      const discrepancy = dec(dto.countedAmount).minus(expected);
      if (!discrepancy.isZero() && !dto.note?.trim()) {
        throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
          note: [`Razlika je ${discrepancy.toFixed(2)} RSD — upišite objašnjenje.`],
        });
      }
      await tx.driverCashShift.update({
        where: { id: shiftId },
        data: {
          status: 'RECONCILED',
          countedAmount: dto.countedAmount,
          discrepancy: discrepancy.toFixed(2),
          reconciledById: actorId,
          reconciledAt: this.clock.now(),
          reconcileNote: dto.note?.trim() || null,
        },
      });
      await this.audit.record(
        {
          action: 'cash.reconcile',
          entityType: 'DriverCashShift',
          entityId: shiftId,
          actorUserId: actorId,
          after: {
            countedAmount: dto.countedAmount,
            expected: expected.toFixed(2),
            discrepancy: discrepancy.toFixed(2),
          },
          reason: dto.note,
          request: req,
        },
        tx,
      );
      return row;
    });
    return shiftView(this.prisma, shift.driverUserId, fromDbDate(shift.shiftDate));
  }

  // ── Exceptions ──────────────────────────────────────────────────────────────

  async exceptions(
    kitchenId: string,
    status?: 'OPEN' | 'RESOLVED',
  ): Promise<DeliveryExceptionDto[]> {
    const rows = await this.prisma.deliveryException.findMany({
      where: { ...(status ? { status } : {}), shipment: { kitchenId } },
      include: {
        shipment: {
          include: {
            subscription: {
              include: { order: true, user: { include: { customerProfile: true } } },
            },
            manifest: { include: { units: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const now = this.clock.now();
    return rows.map((e) => {
      const units = (e.shipment.manifest?.units ?? []).filter((u) => u.status === 'RETURNED');
      const useBy =
        units
          .map((u) => u.useByAt)
          .filter((d): d is Date => !!d)
          .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
      return {
        id: e.id,
        type: e.type,
        note: e.note,
        status: e.status,
        resolution: e.resolution,
        resolutionNote: e.resolutionNote,
        createdAt: e.createdAt.toISOString(),
        shipmentId: e.shipmentId,
        dispatchDate: fromDbDate(e.shipment.dispatchDate),
        customer:
          e.shipment.subscription.user.customerProfile?.displayName ??
          e.shipment.subscription.user.email,
        orderNumber: e.shipment.subscription.order.number,
        address: addressLabel(e.shipment.addressSnapshot as TAddressSnapshot),
        useByAt: useBy?.toISOString() ?? null,
        canReattempt:
          e.status === 'OPEN' &&
          e.shipment.status === 'FAILED' &&
          units.length > 0 &&
          !!useBy &&
          useBy > now &&
          !['TEMPERATURE', 'DAMAGED', 'EXPIRED'].includes(e.type),
      };
    });
  }

  /**
   * REATTEMPT puts the same box back to dispatch (same day, before use-by, never after a
   * temperature, damage or expiry problem). DISCARD writes the food off.
   */
  async resolve(id: string, dto: ResolveExceptionDto, actorId: string, req: Request) {
    const kitchenId = await this.prisma.$transaction(async (tx) => {
      const e = await tx.deliveryException.findUnique({
        where: { id },
        include: { shipment: true },
      });
      if (!e) throw notFound();
      if (e.status !== 'OPEN') throw conflict('Izuzetak je već rešen.');
      const s = e.shipment;
      const now = this.clock.now();
      if (dto.resolution === 'REATTEMPT') {
        if (s.status !== 'FAILED' || !s.manifestId) throw conflict('Kutija nije vraćena.');
        if (['TEMPERATURE', 'DAMAGED', 'EXPIRED'].includes(e.type)) {
          throw new AppException(
            'DELIVERY_BLOCKED',
            HttpStatus.UNPROCESSABLE_ENTITY,
            'Hrana posle ovog problema ne sme ponovo na dostavu.',
          );
        }
        const units = await tx.packageUnit.findMany({
          where: { manifestId: s.manifestId, status: 'RETURNED' },
        });
        if (units.length === 0 || units.some((u) => !u.useByAt || u.useByAt <= now)) {
          throw new AppException(
            'DELIVERY_BLOCKED',
            HttpStatus.UNPROCESSABLE_ENTITY,
            'Rok upotrebe ne dozvoljava novu dostavu.',
          );
        }
        await tx.packageUnit.updateMany({
          where: { id: { in: units.map((u) => u.id) } },
          data: { status: 'VERIFIED' },
        });
        await tx.deliveryBatch.update({
          where: { id: s.id },
          data: {
            status: 'READY_FOR_DISPATCH',
            stopId: null,
            failedAt: null,
            version: { increment: 1 },
          },
        });
        // Pickup scans are evidence and stay; the next loading scans are new route evidence.
        await this.dispatch.assignCod(tx, s.orderId);
      } else {
        if (s.manifestId) {
          await tx.packageUnit.updateMany({
            where: { manifestId: s.manifestId, status: { in: ['RETURNED', 'VERIFIED'] } },
            data: { status: 'DISCARDED' },
          });
        }
        await tx.orderEvent.create({
          data: {
            orderId: s.orderId,
            type: 'DELIVERY_DISCARDED',
            data: { shipmentId: s.id, note: dto.note, compensation: 'finance review' },
            actorUserId: actorId,
          },
        });
      }
      await tx.deliveryException.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          resolution: dto.resolution,
          resolutionNote: dto.note.trim(),
          resolvedById: actorId,
          resolvedAt: now,
        },
      });
      await this.audit.record(
        {
          action: 'delivery.resolve_exception',
          entityType: 'DeliveryException',
          entityId: id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
      return s.kitchenId;
    });
    return this.exceptions(kitchenId);
  }
}
