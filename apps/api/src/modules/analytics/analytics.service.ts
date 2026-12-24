import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import {
  addDays,
  daysBetween,
  isLocalDate,
  localDateOf,
  localTimeToInstant,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { ACTIVE_DAY_STATUSES } from '../subscriptions/schedule.service.js';
import type {
  AlertDto,
  AnalyticsSummaryDto,
  DailyPointDto,
  MetricDto,
  MetricGroupDto,
} from './analytics.dto.js';

const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });

type TNumbers = Record<string, TDec>;

/**
 * Management dashboards (spec §15.1, §15.7, ADR 013): sales, money in/out, material cost,
 * production, stock, delivery and customers for a period next to the previous period of the
 * same length. Figures come straight from the ledgers (no separate snapshot table yet).
 */
@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  private async period(kitchenId: string, from: TLocalDate, to: TLocalDate): Promise<TNumbers> {
    const db = this.prisma;
    const start = localTimeToInstant(from);
    const end = localTimeToInstant(addDays(to, 1));
    const days = { gte: toDbDate(from), lte: toDbDate(to) };
    const orders = await db.order.findMany({
      where: {
        status: 'CONFIRMED',
        confirmedAt: { gte: start, lt: end },
        subscription: { kitchenId },
      },
      select: { totalAmount: true, netAmount: true, vatAmount: true, discountAmount: true },
    });
    const sumOf = <T>(rows: T[], pick: (r: T) => { toString(): string } | null | undefined) =>
      rows.reduce((a, r) => a.plus(dec(pick(r) ?? 0)), ZERO);
    const ledger = await db.financialLedgerEntry.findMany({
      where: { createdAt: { gte: start, lt: end }, order: { subscription: { kitchenId } } },
      select: { type: true, amount: true },
    });
    const ledgerSum = (type: string) =>
      sumOf(
        ledger.filter((l) => l.type === type),
        (l) => l.amount,
      );
    const batches = await db.productionBatch.findMany({
      where: { kitchenId, plan: { productionDate: days } },
      select: {
        status: true,
        plannedPortions: true,
        producedPortions: true,
        wastedPortions: true,
        estimatedMaterialCost: true,
        actualMaterialCost: true,
      },
    });
    const waste = await db.stockMovement.findMany({
      where: { kitchenId, type: 'WASTE', createdAt: { gte: start, lt: end } },
      include: { lot: { select: { unitCost: true } } },
    });
    const shipments = await db.deliveryBatch.findMany({
      where: { kitchenId, dispatchDate: days, status: { not: 'CANCELLED' } },
      select: { status: true, onTime: true },
    });
    const meals = await db.mealSelection.aggregate({
      where: {
        consumptionDay: { kitchenId, localDate: days, status: { in: [...ACTIVE_DAY_STATUSES] } },
      },
      _sum: { quantity: true },
    });
    const newSubs = await db.subscription.count({
      where: { kitchenId, activatedAt: { gte: start, lt: end } },
    });
    const delivered = shipments.filter((s) => s.status === 'DELIVERED');
    const net = sumOf(orders, (o) => o.netAmount);
    const actual = sumOf(batches, (b) => b.actualMaterialCost);
    return {
      orders: dec(orders.length),
      gross: sumOf(orders, (o) => o.totalAmount),
      net,
      vat: sumOf(orders, (o) => o.vatAmount),
      discounts: sumOf(orders, (o) => o.discountAmount),
      captured: ledgerSum('CAPTURE'),
      cod: ledgerSum('COD_COLLECTION'),
      refunded: ledgerSum('REFUND'),
      credited: ledgerSum('CREDIT'),
      estimatedCost: sumOf(batches, (b) => b.estimatedMaterialCost),
      actualCost: actual,
      portionsPlanned: dec(batches.reduce((n, b) => n + b.plannedPortions, 0)),
      portionsWasted: dec(batches.reduce((n, b) => n + (b.wastedPortions ?? 0), 0)),
      batchesRejected: dec(batches.filter((b) => b.status === 'REJECTED').length),
      stockWaste: waste.reduce(
        (a, m) => a.plus(dec(m.quantity).neg().times(dec(m.lot.unitCost))),
        ZERO,
      ),
      mealsEaten: dec(meals._sum.quantity ?? 0),
      boxes: dec(shipments.length),
      delivered: dec(delivered.length),
      onTimePct: delivered.length
        ? dec(delivered.filter((s) => s.onTime).length)
            .times(100)
            .div(delivered.length)
        : ZERO,
      failed: dec(shipments.filter((s) => s.status === 'FAILED').length),
      newSubscriptions: dec(newSubs),
    };
  }

  async summary(kitchenId: string, from: string, to: string): Promise<AnalyticsSummaryDto> {
    if (!isLocalDate(from)) throw invalid('from', 'Neispravan datum.');
    if (!isLocalDate(to)) throw invalid('to', 'Neispravan datum.');
    if (to < from || daysBetween(from, to) > 92) throw invalid('to', 'Period od 1 do 93 dana.');
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) {
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    }
    const length = daysBetween(from, to) + 1;
    const previousTo = addDays(from, -1);
    const previousFrom = addDays(from, -length);
    const now = await this.period(kitchenId, from, to);
    const before = await this.period(kitchenId, previousFrom, previousTo);
    const m = (
      key: keyof TNumbers & string,
      label: string,
      unit: MetricDto['unit'],
      note: string | null = null,
    ): MetricDto => ({
      key,
      label,
      unit,
      value: unit === 'count' ? now[key]!.toFixed(0) : now[key]!.toFixed(2),
      previous: unit === 'count' ? before[key]!.toFixed(0) : before[key]!.toFixed(2),
      note,
    });
    const stock = await this.stockNow(kitchenId);
    const groups: MetricGroupDto[] = [
      {
        key: 'sales',
        title: 'Prodaja',
        metrics: [
          m('gross', 'Prodato (bruto)', 'money', 'Potvrđene porudžbine u periodu'),
          m('net', 'Neto bez PDV-a', 'money'),
          m('vat', 'PDV', 'money'),
          m('discounts', 'Popusti', 'money'),
          m('orders', 'Porudžbine', 'count'),
          m('newSubscriptions', 'Nove pretplate', 'count'),
        ],
      },
      {
        key: 'money',
        title: 'Novac',
        metrics: [
          m('captured', 'Naplaćeno onlajn', 'money'),
          m('cod', 'Naplaćeno pouzećem', 'money'),
          m('refunded', 'Vraćeno', 'money'),
          m('credited', 'Odobren kredit', 'money', 'Kredit nije isplata novca'),
        ],
      },
      {
        key: 'production',
        title: 'Proizvodnja i troškovi',
        metrics: [
          m('portionsPlanned', 'Porcije u proizvodnji', 'count'),
          m('portionsWasted', 'Otpisane porcije', 'count'),
          m('batchesRejected', 'Odbačene serije', 'count'),
          m('estimatedCost', 'Materijal — procena', 'money'),
          m('actualCost', 'Materijal — stvarno', 'money', 'Izdati lotovi × nabavna cena'),
          m('stockWaste', 'Otpis zaliha', 'money'),
        ],
      },
      {
        key: 'delivery',
        title: 'Dostava',
        metrics: [
          m('mealsEaten', 'Obroka za jelo', 'count'),
          m('boxes', 'Kutije', 'count'),
          m('delivered', 'Isporučeno', 'count'),
          m('onTimePct', 'Na vreme', 'percent'),
          m('failed', 'Neuspele dostave', 'count'),
        ],
      },
      {
        key: 'stock',
        title: 'Zalihe sada',
        metrics: [
          {
            key: 'stockValue',
            label: 'Vrednost zaliha',
            unit: 'money',
            value: stock.value.toFixed(2),
            previous: null,
            note: 'Na stanju × nabavna cena',
          },
          {
            key: 'expiringLots',
            label: 'Lotovi ističu za ≤ 2 dana',
            unit: 'count',
            value: String(stock.expiring),
            previous: null,
            note: null,
          },
          {
            key: 'activeSubscriptions',
            label: 'Aktivne pretplate',
            unit: 'count',
            value: String(stock.activeSubscriptions),
            previous: null,
            note: null,
          },
        ],
      },
    ];
    return {
      kitchenId,
      from,
      to,
      previousFrom,
      previousTo,
      groups,
      daily: await this.daily(kitchenId, from, to),
    };
  }

  private async stockNow(kitchenId: string) {
    const lots = await this.prisma.stockLot.findMany({
      where: { kitchenId, status: 'AVAILABLE' },
      select: { id: true, unitCost: true, expiryDate: true },
    });
    const sums = await this.prisma.stockMovement.groupBy({
      by: ['lotId'],
      where: { lotId: { in: lots.map((l) => l.id) } },
      _sum: { quantity: true },
    });
    const onHand = new Map(sums.map((s) => [s.lotId, dec(s._sum.quantity ?? 0)]));
    const soon = toDbDate(addDays(localDateOf(this.clock.now()), 2));
    return {
      value: lots.reduce((a, l) => a.plus((onHand.get(l.id) ?? ZERO).times(dec(l.unitCost))), ZERO),
      expiring: lots.filter(
        (l) => l.expiryDate && l.expiryDate <= soon && (onHand.get(l.id) ?? ZERO).gt(0),
      ).length,
      activeSubscriptions: await this.prisma.subscription.count({
        where: { kitchenId, status: 'ACTIVE' },
      }),
    };
  }

  private async daily(
    kitchenId: string,
    from: TLocalDate,
    to: TLocalDate,
  ): Promise<DailyPointDto[]> {
    const out: DailyPointDto[] = [];
    const orders = await this.prisma.order.findMany({
      where: {
        status: 'CONFIRMED',
        confirmedAt: { gte: localTimeToInstant(from), lt: localTimeToInstant(addDays(to, 1)) },
        subscription: { kitchenId },
      },
      select: { totalAmount: true, confirmedAt: true },
    });
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const meals = await this.prisma.mealSelection.aggregate({
        where: {
          consumptionDay: {
            kitchenId,
            localDate: toDbDate(d),
            status: { in: [...ACTIVE_DAY_STATUSES] },
          },
        },
        _sum: { quantity: true },
      });
      const delivered = await this.prisma.deliveryBatch.count({
        where: { kitchenId, dispatchDate: toDbDate(d), status: 'DELIVERED' },
      });
      const cost = await this.prisma.productionBatch.aggregate({
        where: { kitchenId, plan: { productionDate: toDbDate(d) } },
        _sum: { actualMaterialCost: true },
      });
      out.push({
        date: d,
        sales: orders
          .filter((o) => o.confirmedAt && localDateOf(o.confirmedAt) === d)
          .reduce((a, o) => a.plus(dec(o.totalAmount)), ZERO)
          .toFixed(2),
        mealsEaten: meals._sum.quantity ?? 0,
        boxesDelivered: delivered,
        materialCost: dec(cost._sum.actualMaterialCost ?? 0).toFixed(2),
      });
    }
    return out;
  }

  /** Alert center (spec §15.1): everything that needs a person, with where to act. */
  async alerts(): Promise<AlertDto[]> {
    const db = this.prisma;
    const now = this.clock.now();
    const today = localDateOf(now);
    const list: AlertDto[] = [
      {
        key: 'safety-review',
        tone: 'danger',
        title: 'Obroci na proveri bezbednosti',
        count: await db.mealSelection.count({
          where: {
            status: 'SAFETY_REVIEW',
            consumptionDay: { status: { in: [...ACTIVE_DAY_STATUSES] } },
          },
        }),
        href: '/change-requests',
      },
      {
        key: 'fiscal',
        tone: 'danger',
        title: 'Fiskalni računi nisu izdati',
        count: await db.fiscalDocument.count({
          where: {
            OR: [
              { status: 'FAILED' },
              { status: 'PENDING', createdAt: { lt: new Date(now.getTime() - 30 * 60_000) } },
            ],
          },
        }),
        href: '/fiscalization',
      },
      {
        key: 'delivery-exceptions',
        tone: 'warning',
        title: 'Neuspele dostave čekaju odluku',
        count: await db.deliveryException.count({ where: { status: 'OPEN' } }),
        href: '/deliveries',
      },
      {
        key: 'late-routes',
        tone: 'warning',
        title: 'Rute koje kasne (procena uživo)',
        count: await db.deliveryRoute.count({
          where: {
            status: 'IN_PROGRESS',
            stops: { some: { liveLate: true, status: { in: ['PENDING', 'ARRIVED'] } } },
          },
        }),
        href: '/routes',
      },
      {
        key: 'cash',
        tone: 'warning',
        title: 'Gotovina čeka usaglašavanje',
        count: await db.driverCashShift.count({ where: { status: 'SUBMITTED' } }),
        href: '/drivers/cash',
      },
      {
        key: 'expiring-stock',
        tone: 'warning',
        title: 'Lotovi ističu za ≤ 2 dana',
        count: await db.stockLot.count({
          where: {
            status: 'AVAILABLE',
            expiryDate: { lte: toDbDate(addDays(today, 2)), gte: toDbDate(today) },
          },
        }),
        href: '/inventory',
      },
      {
        key: 'refunds',
        tone: 'warning',
        title: 'Povraćaji nisu uspeli',
        count: await db.refund.count({ where: { status: 'FAILED' } }),
        href: '/payments',
      },
      {
        key: 'purchase-orders',
        tone: 'info',
        title: 'Narudžbenice kasne',
        count: await db.purchaseOrder.count({
          where: { status: 'SENT', expectedDeliveryDate: { lt: toDbDate(today) } },
        }),
        href: '/procurement/orders',
      },
      {
        key: 'privacy',
        tone: 'info',
        title: 'Zahtevi za brisanje naloga',
        count: await db.privacyRequest.count({ where: { status: 'PENDING' } }),
        href: '/privacy-requests',
      },
      {
        key: 'change-requests',
        tone: 'info',
        title: 'Zahtevi kupaca za izmenu',
        count: await db.changeRequest.count({
          where: { status: 'PENDING_REVIEW', category: { not: 'SAFETY_REVIEW' } },
        }),
        href: '/change-requests',
      },
    ];
    return list.filter((a) => a.count > 0);
  }
}
