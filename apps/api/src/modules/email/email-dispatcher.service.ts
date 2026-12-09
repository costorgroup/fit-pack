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
import { EMAIL_SENDER, type IEmailSender } from './email-sender.js';
import { unsubscribeHeaders } from './unsubscribe.js';

const POLL_INTERVAL_MS = 2_000;

const withHeaders = (
  ...sets: (Record<string, string> | null | undefined)[]
): { headers?: Record<string, string> } => {
  const headers = Object.assign({}, ...sets.filter(Boolean)) as Record<string, string>;
  return Object.keys(headers).length ? { headers } : {};
};
const BATCH_SIZE = 10;
const LEASE_SECONDS = 120;
export const MAX_EMAIL_ATTEMPTS = 8;

type TClaimedRow = {
  id: string;
  toEmail: string;
  subject: string;
  html: string | null;
  text: string | null;
  attempts: number;
  userId: string | null;
  template: string;
  fromAddress: string | null;
  headers: Record<string, string> | null;
};

/** Polls the outbox; safe with several API instances (FOR UPDATE SKIP LOCKED + lease). */
@Injectable()
export class EmailDispatcherService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(EmailDispatcherService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(EMAIL_SENDER) private readonly sender: IEmailSender,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.email.dispatcherEnabled) return;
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
      this.logger.error('Email dispatch failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }

  /** Claims and sends one batch. Returns the number of messages handled. */
  async processBatch(): Promise<number> {
    const rows = await this.prisma.$queryRaw<TClaimedRow[]>`
      UPDATE "email_outbox" SET
        "attempts" = "attempts" + 1,
        "nextAttemptAt" = now() + make_interval(secs => ${LEASE_SECONDS})
      WHERE "id" IN (
        SELECT "id" FROM "email_outbox"
        WHERE "status" = 'PENDING' AND "nextAttemptAt" <= now()
        ORDER BY "createdAt"
        LIMIT ${BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id", "toEmail", "subject", "html", "text", "attempts", "userId", "template",
        "fromAddress", "headers"`;

    for (const row of rows) {
      try {
        await this.sender.send({
          from: row.fromAddress ?? this.config.email.from,
          to: row.toEmail,
          subject: row.subject,
          html: row.html ?? '',
          text: row.text ?? '',
          ...(this.config.email.replyTo ? { replyTo: this.config.email.replyTo } : {}),
          ...withHeaders(
            row.headers,
            unsubscribeHeaders(this.config.publicUrl, this.config.jwt.refreshSecret, row).headers,
          ),
        });
        await this.prisma.emailOutbox.update({
          where: { id: row.id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            provider: this.sender.name,
            lastError: null,
            ...(this.sender.redactAfterSend ? { html: null, text: null } : {}),
          },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const failed = row.attempts >= MAX_EMAIL_ATTEMPTS;
        const backoffSeconds = Math.min(2 ** row.attempts * 15, 3_600);
        await this.prisma.emailOutbox.update({
          where: { id: row.id },
          data: {
            status: failed ? 'FAILED' : 'PENDING',
            lastError: message.slice(0, 500),
            nextAttemptAt: new Date(Date.now() + backoffSeconds * 1000),
          },
        });
        this.logger.warn(`Email ${row.id} attempt ${row.attempts} failed: ${message}`);
      }
    }
    return rows.length;
  }
}
