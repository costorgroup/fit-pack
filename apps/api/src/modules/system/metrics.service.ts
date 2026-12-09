import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { PrismaService } from '../../database/prisma.service.js';

/** In-process request counters (per instance; scrape every instance). */
@Injectable()
export class MetricsService {
  private readonly requests = new Map<string, number>();
  private durationSumMs = 0;
  private durationCount = 0;
  private readonly started = Date.now();

  constructor(private readonly prisma: PrismaService) {}

  record(method: string, status: number, ms: number) {
    const key = `${method}|${Math.floor(status / 100)}xx`;
    this.requests.set(key, (this.requests.get(key) ?? 0) + 1);
    this.durationSumMs += ms;
    this.durationCount += 1;
  }

  /** Prometheus text exposition: request counters and business gauges for alerting. */
  async render(): Promise<string> {
    const db = this.prisma;
    const lines: string[] = [];
    const gauge = (name: string, help: string, rows: [string, number][]) => {
      lines.push(`# HELP ${name} ${help}`, `# TYPE ${name} gauge`);
      for (const [labels, value] of rows) lines.push(`${name}${labels} ${value}`);
    };
    lines.push(
      '# HELP fitpack_http_requests_total HTTP requests by method and status class.',
      '# TYPE fitpack_http_requests_total counter',
    );
    for (const [key, value] of this.requests) {
      const [method, status] = key.split('|');
      lines.push(`fitpack_http_requests_total{method="${method}",status="${status}"} ${value}`);
    }
    lines.push(
      '# HELP fitpack_http_request_duration_ms Request duration.',
      '# TYPE fitpack_http_request_duration_ms summary',
      `fitpack_http_request_duration_ms_sum ${Math.round(this.durationSumMs)}`,
      `fitpack_http_request_duration_ms_count ${this.durationCount}`,
    );
    const fiscal = await db.fiscalDocument.groupBy({ by: ['status'], _count: { _all: true } });
    gauge(
      'fitpack_fiscal_documents',
      'Fiscal documents by status (alert on FAILED > 0).',
      fiscal.map((f) => [`{status="${f.status}"}`, f._count._all]),
    );
    const email = await db.emailOutbox.groupBy({ by: ['status'], _count: { _all: true } });
    gauge(
      'fitpack_email_outbox',
      'E-mails by status (alert on FAILED growth).',
      email.map((e) => [`{status="${e.status}"}`, e._count._all]),
    );
    gauge('fitpack_delivery_exceptions_open', 'Failed deliveries awaiting a decision.', [
      ['', await db.deliveryException.count({ where: { status: 'OPEN' } })],
    ]);
    gauge('fitpack_safety_reviews_open', 'Meals in safety review.', [
      ['', await db.mealSelection.count({ where: { status: 'SAFETY_REVIEW' } })],
    ]);
    gauge('fitpack_cash_shifts_unreconciled', 'Driver cash shifts submitted but not reconciled.', [
      ['', await db.driverCashShift.count({ where: { status: 'SUBMITTED' } })],
    ]);
    gauge('fitpack_refunds_failed', 'Refunds that failed at the provider.', [
      ['', await db.refund.count({ where: { status: 'FAILED' } })],
    ]);
    gauge('fitpack_process_uptime_seconds', 'Process uptime.', [
      ['', Math.round((Date.now() - this.started) / 1000)],
    ]);
    return `${lines.join('\n')}\n`;
  }
}

@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  constructor(private readonly metrics: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      this.metrics.record(
        req.method,
        res.statusCode,
        Number(process.hrtime.bigint() - started) / 1e6,
      );
    });
    next();
  }
}
