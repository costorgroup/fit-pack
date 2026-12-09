import { Injectable } from '@nestjs/common';
import { type TRenderedEmail } from '@fitpack/emails';
import { type Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

export type TEmailBrand = { companyName: string; accentHex: string };

@Injectable()
export class EmailOutboxService {
  private brandCache: { value: TEmailBrand; at: number } | undefined;

  constructor(private readonly prisma: PrismaService) {}

  /** Enqueue inside the caller's transaction so the email exists iff the change commits. */
  async enqueue(
    tx: Prisma.TransactionClient,
    input: {
      userId?: string | null;
      template: string;
      to: string;
      email: TRenderedEmail;
      /** Sender override, e.g. the support address (ADR 032). */
      from?: string;
      /** Extra headers, e.g. Message-ID / In-Reply-To for support threads. */
      headers?: Record<string, string>;
    },
  ): Promise<void> {
    // A household member has no mailbox: the owner who manages it receives its e-mails.
    let to = input.to;
    if (input.userId) {
      const user = await tx.user.findUnique({
        where: { id: input.userId },
        select: { managedBy: { select: { email: true } } },
      });
      if (user?.managedBy) to = user.managedBy.email;
    }
    await tx.emailOutbox.create({
      data: {
        userId: input.userId ?? null,
        template: input.template,
        toEmail: to,
        subject: input.email.subject,
        html: input.email.html,
        text: input.email.text,
        fromAddress: input.from ?? null,
        ...(input.headers ? { headers: input.headers } : {}),
      },
    });
  }

  async recentlySent(to: string, template: string, withinMs: number): Promise<boolean> {
    const found = await this.prisma.emailOutbox.findFirst({
      where: { toEmail: to, template, createdAt: { gt: new Date(Date.now() - withinMs) } },
      select: { id: true },
    });
    return !!found;
  }

  /** Brand used in email layouts (cached for a minute). */
  async brand(): Promise<TEmailBrand> {
    if (this.brandCache && Date.now() - this.brandCache.at < 60_000) return this.brandCache.value;
    const row = await this.prisma.publicBrandSetting.findUnique({ where: { key: 'default' } });
    const value = {
      companyName: row?.companyName ?? 'FitPack',
      accentHex: row?.accentHex ?? '#8CDF25',
    };
    this.brandCache = { value, at: Date.now() };
    return value;
  }
}
