import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/time/clock.js';
import { addDays, fromDbDate, localDateOf } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { deliveriesFor } from '../subscriptions/day-view.js';
import { ScheduleService } from '../subscriptions/schedule.service.js';
import type { CustomerDeliveryDto } from './dto/delivery.dto.js';
import { customerLiveEta, windowLabel } from './view.js';

const PROBLEM_LABELS: Record<string, string> = {
  CUSTOMER_ABSENT: 'Niko nije bio na adresi.',
  WRONG_ADDRESS: 'Adresa nije pronađena.',
  DAMAGED: 'Pakovanje je oštećeno.',
  TEMPERATURE: 'Hrana nije bila na propisanoj temperaturi.',
  PAYMENT_REFUSED: 'Pouzeće nije plaćeno.',
  MISSING_PACKAGE: 'Kutija nije bila spremna za utovar.',
  EXPIRED: 'Rok upotrebe je istekao pre predaje.',
  OTHER: 'Dostava nije uspela.',
};

/**
 * The customer's deliveries (spec §14.5): last week and the next two weeks, each with its
 * accepted window, the days it covers and progress — scheduled and preparing come from the
 * meal days, everything after dispatch planning from the shipment itself; on the road an
 * arrival range from the live estimate (ADR 015).
 */
@Injectable()
export class CustomerDeliveriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly clock: Clock,
  ) {}

  async list(userId: string): Promise<CustomerDeliveryDto[]> {
    const today = localDateOf(this.clock.now());
    const from = addDays(today, -7);
    const to = addDays(today, 14);
    const subs = await this.prisma.subscription.findMany({
      where: { userId, status: { in: ['ACTIVE', 'COMPLETED'] } },
      include: { order: true },
    });
    const out: CustomerDeliveryDto[] = [];
    for (const sub of subs) {
      const map = await deliveriesFor(this.prisma, this.schedule, sub.id);
      const days = await this.prisma.consumptionDay.findMany({ where: { subscriptionId: sub.id } });
      const shipments = await this.prisma.deliveryBatch.findMany({
        where: { subscriptionId: sub.id, status: { not: 'CANCELLED' } },
        include: {
          collection: true,
          exceptions: { orderBy: { createdAt: 'desc' }, take: 1 },
          stop: {
            include: {
              route: { include: { stops: { select: { sequence: true, status: true } } } },
            },
          },
        },
      });
      const seen = new Set<string>();
      for (const list of map.values()) {
        for (const d of list) {
          const key = `${d.deliveryDate}|${d.windowLabel}`;
          if (seen.has(key) || d.deliveryDate < from || d.deliveryDate > to) continue;
          seen.add(key);
          const shipment = shipments.find(
            (s) =>
              fromDbDate(s.dispatchDate) === d.deliveryDate &&
              windowLabel(s.windowStartMinute, s.windowEndMinute) === d.windowLabel,
          );
          const dayStatuses = days
            .filter((x) => d.consumptionDates.includes(fromDbDate(x.localDate)))
            .map((x) => x.status);
          const status =
            shipment?.status ??
            (dayStatuses.some((s) => s === 'IN_PRODUCTION' || s === 'PACKED')
              ? 'PREPARING'
              : 'SCHEDULED');
          const live =
            shipment?.stop && shipment.status === 'OUT_FOR_DELIVERY'
              ? customerLiveEta(shipment.stop.route, shipment.stop, shipment.windowStartMinute)
              : null;
          out.push({
            deliveryDate: d.deliveryDate,
            windowLabel: d.windowLabel,
            consumptionDates: d.consumptionDates,
            status,
            orderNumber: sub.order.number,
            codDue:
              shipment && dec(shipment.codAmount).gt(0) && !shipment.collection
                ? dec(shipment.codAmount).toFixed(2)
                : null,
            deliveredAt: shipment?.deliveredAt?.toISOString() ?? null,
            problem:
              shipment?.status === 'FAILED'
                ? (PROBLEM_LABELS[shipment.exceptions[0]?.type ?? 'OTHER'] ?? PROBLEM_LABELS.OTHER!)
                : null,
            etaRange: live?.label ?? null,
            stopsBefore: live?.stopsBefore ?? null,
          });
        }
      }
    }
    return out.sort(
      (a, b) =>
        a.deliveryDate.localeCompare(b.deliveryDate) || a.windowLabel.localeCompare(b.windowLabel),
    );
  }
}
