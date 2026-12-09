import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { RedisService } from '../../redis/redis.service.js';
import { type DependencyHealthDto, type HealthDto } from './health.dto.js';

const PROBE_TIMEOUT_MS = 2_000;

const probe = async (check: () => Promise<unknown>): Promise<DependencyHealthDto> => {
  const started = performance.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      check(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), PROBE_TIMEOUT_MS);
      }),
    ]);
    return { status: 'up', latencyMs: Math.round(performance.now() - started) };
  } catch (error) {
    return {
      status: 'down',
      latencyMs: Math.round(performance.now() - started),
      // Short, non-sensitive reason only (no connection strings).
      error:
        (error as NodeJS.ErrnoException | undefined)?.code ??
        (error instanceof Error ? error.name : 'Error'),
    };
  } finally {
    clearTimeout(timer);
  }
};

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async check(): Promise<HealthDto> {
    const [database, redis] = await Promise.all([
      probe(() => this.prisma.$queryRaw`SELECT 1`),
      probe(() => this.redis.ping()),
    ]);
    const status =
      database.status === 'down' ? 'down' : redis.status === 'down' ? 'degraded' : 'ok';
    return { status, checks: { database, redis }, time: new Date().toISOString() };
  }
}
