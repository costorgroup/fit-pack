import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { APP_CONFIG } from '../config/config.module.js';
import { type TAppConfig } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { pgPoolConfig } from './pg-pool-config.js';

/** Prisma client over node-postgres. Connects lazily on first query. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(APP_CONFIG) config: TAppConfig) {
    super({ adapter: new PrismaPg(pgPoolConfig(config.databaseUrl, config.databaseCaCert)) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
