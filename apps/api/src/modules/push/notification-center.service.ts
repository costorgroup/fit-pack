import { Injectable } from '@nestjs/common';
import { type NotificationCategory, type Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';
import { PushService } from './push.service.js';

type TDb = Prisma.TransactionClient | PrismaService;

export type TNotice = {
  /** The person it is about (a household member's notice goes to the owner). */
  userId: string;
  category: NotificationCategory;
  template: string;
  title: string;
  body: string;
  /** App path that opens the subject; shared by web and phone. */
  href: string | null;
  /** Also to the phones that allowed notifications (default true). */
  push?: boolean;
};

/**
 * The notification center (ADR 033). Every notice is kept for the reader — web bell and phone
 * screen — even when e-mail or push are off or undelivered, and is pushed to phones too.
 */
@Injectable()
export class NotificationCenterService {
  constructor(private readonly push: PushService) {}

  async send(tx: TDb, notice: TNotice): Promise<void> {
    const person = await tx.user.findUnique({
      where: { id: notice.userId },
      select: { managedById: true, customerProfile: { select: { displayName: true } } },
    });
    if (!person) return;
    const name = person.customerProfile?.displayName;
    await tx.notification.create({
      data: {
        userId: person.managedById ?? notice.userId,
        personId: person.managedById ? notice.userId : null,
        category: notice.category,
        template: notice.template,
        title: (person.managedById && name ? `${name}: ${notice.title}` : notice.title).slice(
          0,
          160,
        ),
        body: notice.body.slice(0, 1000),
        href: notice.href,
      },
    });
    if (notice.push !== false) {
      await this.push.enqueue(tx as Prisma.TransactionClient, {
        userId: notice.userId,
        template: notice.template,
        title: notice.title,
        body: notice.body,
        href: notice.href ?? '/notifications',
      });
    }
  }
}
