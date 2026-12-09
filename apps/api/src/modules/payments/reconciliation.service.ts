import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDays,
  daysBetween,
  fromDbDate,
  isLocalDate,
  localTimeToInstant,
  toDbDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec, ZERO } from '../catalog/calc/decimal.js';
import type { ReconciliationDto, ReconciliationIssueDto } from './dto/finance.dto.js';

const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });

/**
 * Payment reconciliation (spec §13.2, §15.7, ADR 013): money received and returned per method,
 * cash collected vs reconciled, and every mismatch between provider payments, the ledger,
 * cash shifts and fiscal receipts — listed with an order reference, never silently fixed.
 */
@Injectable()
export class ReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async report(from: string, to: string): Promise<ReconciliationDto> {
    if (!isLocalDate(from)) throw invalid('from', 'Neispravan datum.');
    if (!isLocalDate(to)) throw invalid('to', 'Neispravan datum.');
    if (to < from || daysBetween(from, to) > 92) throw invalid('to', 'Period do 93 dana.');
    const start = localTimeToInstant(from);
    const end = localTimeToInstant(addDays(to, 1));
    const db = this.prisma;
    const issues: ReconciliationIssueDto[] = [];
    const money = (v: { toString(): string }) => dec(v).toFixed(2);

    const ledger = await db.financialLedgerEntry.findMany({
      where: { createdAt: { gte: start, lt: end } },
      include: { order: { select: { number: true, paymentMethod: true } }, paymentIntent: true },
    });
    const sum = (type: string) =>
      ledger.filter((l) => l.type === type).reduce((a, l) => a.plus(dec(l.amount)), ZERO);

    // Provider payments vs ledger.
    const paidIntents = await db.paymentIntent.findMany({
      where: { status: 'PAID', paidAt: { gte: start, lt: end } },
      include: {
        order: { select: { number: true } },
        ledgerEntries: { where: { type: 'CAPTURE' } },
      },
    });
    for (const i of paidIntents) {
      if (i.ledgerEntries.length === 0) {
        issues.push({
          kind: 'PAYMENT_NOT_BOOKED',
          severity: 'BLOCKER',
          message: 'Plaćanje potvrđeno kod provajdera, a nije proknjiženo.',
          orderNumber: i.order.number,
          amount: money(i.amount),
        });
      } else if (!dec(i.ledgerEntries[0]!.amount).eq(dec(i.amount))) {
        issues.push({
          kind: 'AMOUNT_MISMATCH',
          severity: 'BLOCKER',
          message: 'Proknjiženi iznos se razlikuje od plaćenog.',
          orderNumber: i.order.number,
          amount: money(i.amount),
        });
      }
    }
    for (const l of ledger.filter((x) => x.type === 'CAPTURE')) {
      if (!l.paymentIntent || l.paymentIntent.status !== 'PAID') {
        issues.push({
          kind: 'BOOKED_WITHOUT_PAYMENT',
          severity: 'BLOCKER',
          message: 'Knjiženje naplate bez potvrđenog plaćanja.',
          orderNumber: l.order.number,
          amount: money(l.amount),
        });
      }
    }

    // Refunds that did not complete.
    const failedRefunds = await db.refund.findMany({
      where: { status: { in: ['FAILED', 'PENDING'] }, createdAt: { gte: start, lt: end } },
      include: { order: { select: { number: true } } },
    });
    for (const r of failedRefunds) {
      issues.push({
        kind: r.status === 'FAILED' ? 'REFUND_FAILED' : 'REFUND_PENDING',
        severity: 'WARNING',
        message:
          r.status === 'FAILED'
            ? `Povraćaj nije uspeo: ${r.failureReason ?? 'nepoznat razlog'}.`
            : 'Povraćaj čeka odgovor provajdera.',
        orderNumber: r.order.number,
        amount: money(r.amount),
      });
    }

    // Cash on delivery: collected vs reconciled shifts.
    const collections = await db.driverCashCollection.findMany({
      where: { collectedAt: { gte: start, lt: end } },
      include: { shift: true, order: { select: { number: true } } },
    });
    for (const c of collections.filter((x) => x.shift.status !== 'RECONCILED')) {
      issues.push({
        kind: 'CASH_NOT_RECONCILED',
        severity: 'WARNING',
        message: 'Naplaćena gotovina još nije usaglašena sa predatom.',
        orderNumber: c.order.number,
        amount: money(c.amount),
      });
    }
    const shifts = await db.driverCashShift.findMany({
      where: { status: 'RECONCILED', shiftDate: { gte: toDbDate(from), lte: toDbDate(to) } },
    });
    for (const s of shifts.filter((x) => x.discrepancy && !dec(x.discrepancy).isZero())) {
      issues.push({
        kind: 'CASH_DISCREPANCY',
        severity: 'INFO',
        message:
          `Razlika u gotovini ${money(s.discrepancy!)} RSD (${fromDbDate(s.shiftDate)}): ${s.reconcileNote ?? ''}`.trim(),
        orderNumber: null,
        amount: money(s.discrepancy!),
      });
    }

    // Fiscal receipts: every money movement needs one; failed or stuck documents are listed.
    const fiscal = await db.fiscalDocument.findMany({
      where: { createdAt: { gte: start, lt: end } },
    });
    const keys = new Set(
      (await db.fiscalDocument.findMany({ select: { dedupeKey: true } })).map((d) => d.dedupeKey),
    );
    for (const i of paidIntents.filter((x) => !keys.has(`capture:${x.id}`))) {
      issues.push({
        kind: 'FISCAL_MISSING',
        severity: 'BLOCKER',
        message: 'Za onlajn plaćanje nema fiskalnog računa.',
        orderNumber: i.order.number,
        amount: money(i.amount),
      });
    }
    for (const c of collections.filter((x) => !keys.has(`cod:${x.shipmentId}`))) {
      issues.push({
        kind: 'FISCAL_MISSING',
        severity: 'BLOCKER',
        message: 'Za naplatu pouzećem nema fiskalnog računa.',
        orderNumber: c.order.number,
        amount: money(c.amount),
      });
    }
    const docs = await db.fiscalDocument.findMany({
      where: { status: { not: 'ISSUED' }, createdAt: { lt: new Date(Date.now() - 30 * 60_000) } },
      include: { order: { select: { number: true } } },
    });
    for (const d of docs) {
      issues.push({
        kind: d.status === 'FAILED' ? 'FISCAL_FAILED' : 'FISCAL_STUCK',
        severity: 'BLOCKER',
        message:
          d.status === 'FAILED'
            ? `Fiskalni račun nije izdat (${d.attempts} pokušaja): ${d.lastError ?? ''}`
            : 'Fiskalni račun čeka duže od 30 minuta.',
        orderNumber: d.order.number,
        amount: money(d.amount),
      });
    }

    const byMethod = new Map<string, { received: typeof ZERO; returned: typeof ZERO }>();
    for (const l of ledger) {
      const m = l.order.paymentMethod;
      const row = byMethod.get(m) ?? { received: ZERO, returned: ZERO };
      if (l.type === 'CAPTURE' || l.type === 'COD_COLLECTION')
        row.received = row.received.plus(dec(l.amount));
      if (l.type === 'REFUND') row.returned = row.returned.plus(dec(l.amount));
      byMethod.set(m, row);
    }
    const captured = sum('CAPTURE');
    const cod = sum('COD_COLLECTION');
    const refunded = sum('REFUND');
    return {
      from,
      to,
      captured: captured.toFixed(2),
      codCollected: cod.toFixed(2),
      refunded: refunded.toFixed(2),
      credited: sum('CREDIT').toFixed(2),
      netReceived: captured.plus(cod).minus(refunded).toFixed(2),
      codReconciled: shifts.reduce((a, s) => a.plus(dec(s.countedAmount ?? 0)), ZERO).toFixed(2),
      codDiscrepancy: shifts.reduce((a, s) => a.plus(dec(s.discrepancy ?? 0)), ZERO).toFixed(2),
      fiscalIssued: fiscal.filter((d) => d.status === 'ISSUED').length,
      byMethod: [...byMethod.entries()].map(([method, v]) => ({
        method,
        received: v.received.toFixed(2),
        returned: v.returned.toFixed(2),
      })),
      issues,
    };
  }
}
