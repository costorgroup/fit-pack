import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { type PushDeviceDto, type RegisterPushDeviceDto } from './dto/push.dto.js';
import { DEV_TOKEN, EXPO_TOKEN } from './push-sender.js';

type TDb = Prisma.TransactionClient;

/** Phone notifications (ADR 021): which devices get them, and queuing one per device. */
@Injectable()
export class PushService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  private assertToken(token: string) {
    if (EXPO_TOKEN.test(token)) return;
    if (DEV_TOKEN.test(token) && this.config.push.devInboxEnabled) return;
    throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
      token: ['Nepoznat oblik oznake uređaja.'],
    });
  }

  async list(userId: string): Promise<PushDeviceDto[]> {
    const devices = await this.prisma.pushDevice.findMany({
      where: { userId, disabledAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return devices.map((d) => ({
      id: d.id,
      platform: d.platform,
      appVersion: d.appVersion,
      development: DEV_TOKEN.test(d.token),
      createdAt: d.createdAt.toISOString(),
      lastSeenAt: d.lastSeenAt.toISOString(),
    }));
  }

  /**
   * Opt-in from the phone. A token is one device: whoever signs in on it last receives its
   * notifications, so an existing row moves to this account.
   */
  async register(userId: string, dto: RegisterPushDeviceDto): Promise<PushDeviceDto[]> {
    this.assertToken(dto.token);
    const data = {
      userId,
      platform: dto.platform,
      appVersion: dto.appVersion ?? null,
      lastSeenAt: new Date(),
      disabledAt: null,
      disabledReason: null,
    };
    await this.prisma.pushDevice.upsert({
      where: { token: dto.token },
      create: { token: dto.token, ...data },
      update: data,
    });
    return this.list(userId);
  }

  async unregister(userId: string, token: string): Promise<PushDeviceDto[]> {
    await this.prisma.pushDevice.deleteMany({ where: { userId, token } });
    return this.list(userId);
  }

  /**
   * Queues one message per active device of the person's account. A household member has no
   * phone of their own: the owner receives it, prefixed with the member's name (ADR 019), and
   * opening it switches the app to that person. Returns how many were queued.
   */
  async enqueue(
    tx: TDb,
    input: { userId: string; template: string; title: string; body: string; href: string },
  ): Promise<number> {
    const user = await tx.user.findUnique({
      where: { id: input.userId },
      select: { managedById: true, customerProfile: { select: { displayName: true } } },
    });
    if (!user) return 0;
    const recipient = user.managedById ?? input.userId;
    const devices = await tx.pushDevice.findMany({
      where: { userId: recipient, disabledAt: null },
      select: { id: true },
    });
    if (devices.length === 0) return 0;
    const name = user.customerProfile?.displayName;
    const title = (user.managedById && name ? `${name}: ${input.title}` : input.title).slice(
      0,
      120,
    );
    await tx.pushOutbox.createMany({
      data: devices.map((d) => ({
        userId: recipient,
        deviceId: d.id,
        template: input.template,
        title,
        body: input.body.slice(0, 500),
        data: { href: input.href, personId: user.managedById ? input.userId : null },
      })),
    });
    return devices.length;
  }
}
