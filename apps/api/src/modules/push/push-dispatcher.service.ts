import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type IPushSender, PUSH_SENDER } from './push-sender.js';

const POLL_INTERVAL_MS = 3_000;
const BATCH_SIZE = 50;
const LEASE_SECONDS = 120;
export const MAX_PUSH_ATTEMPTS = 6;

type TClaimedRow = {
  id: string;
  deviceId: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  attempts: number;
};

/** Polls the push outbox like the e-mail dispatcher (FOR UPDATE SKIP LOCKED + lease). */
@Injectable()
export class PushDispatcherService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PushDispatcherService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH_SENDER) private readonly sender: IPushSender,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.push.dispatcherEnabled) return;
    this.timer = setInterval(() => void this.tick(), POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.processBatch();
    } catch (error) {
      this.logger.error('Push dispatch failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }

  /** Claims and sends one batch. Returns the number of messages handled. */
  async processBatch(): Promise<number> {
    const rows = await this.prisma.$queryRaw<TClaimedRow[]>`
      UPDATE "push_outbox" SET
        "attempts" = "attempts" + 1,
        "nextAttemptAt" = now() + make_interval(secs => ${LEASE_SECONDS})
      WHERE "id" IN (
        SELECT "id" FROM "push_outbox"
        WHERE "status" = 'PENDING' AND "nextAttemptAt" <= now()
        ORDER BY "createdAt"
        LIMIT ${BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id", "deviceId", "title", "body", "data", "attempts"`;
    if (rows.length === 0) return 0;

    const devices = new Map(
      (
        await this.prisma.pushDevice.findMany({
          where: { id: { in: [...new Set(rows.map((r) => r.deviceId))] } },
        })
      ).map((d) => [d.id, d]),
    );
    const sendable = rows.filter((r) => !devices.get(r.deviceId)?.disabledAt);
    for (const r of rows.filter((x) => !sendable.includes(x))) {
      await this.prisma.pushOutbox.update({
        where: { id: r.id },
        data: { status: 'FAILED', lastError: 'Uređaj više ne prima obaveštenja.' },
      });
    }

    let results;
    try {
      results = await this.sender.send(
        sendable.map((r) => ({
          to: devices.get(r.deviceId)!.token,
          title: r.title,
          body: r.body,
          data: r.data,
        })),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      for (const r of sendable) await this.retryLater(r, message);
      this.logger.warn(`Push batch failed: ${message}`);
      return rows.length;
    }

    for (const [i, r] of sendable.entries()) {
      const result = results[i]!;
      if (result.ok) {
        await this.prisma.pushOutbox.update({
          where: { id: r.id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            provider: this.sender.name,
            providerTicket: result.ticket,
            lastError: null,
          },
        });
      } else if (result.deviceGone) {
        await this.prisma.$transaction([
          this.prisma.pushDevice.update({
            where: { id: r.deviceId },
            data: { disabledAt: new Date(), disabledReason: result.error.slice(0, 120) },
          }),
          this.prisma.pushOutbox.update({
            where: { id: r.id },
            data: { status: 'FAILED', provider: this.sender.name, lastError: result.error },
          }),
        ]);
      } else {
        await this.retryLater(r, result.error);
      }
    }
    return rows.length;
  }

  private async retryLater(row: TClaimedRow, message: string) {
    const failed = row.attempts >= MAX_PUSH_ATTEMPTS;
    await this.prisma.pushOutbox.update({
      where: { id: row.id },
      data: {
        status: failed ? 'FAILED' : 'PENDING',
        lastError: message.slice(0, 500),
        nextAttemptAt: new Date(Date.now() + Math.min(2 ** row.attempts * 15, 3_600) * 1000),
      },
    });
  }
}
