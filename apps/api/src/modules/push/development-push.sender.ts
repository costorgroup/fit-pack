import { Logger } from '@nestjs/common';
import type { IPushSender, TPushMessage, TPushResult } from './push-sender.js';

/**
 * DEVELOPMENT ADAPTER: nothing leaves the server. The outbox row itself is the record and is
 * listed by `GET /v1/dev/push-inbox` (outside production only).
 */
export class DevelopmentPushSender implements IPushSender {
  readonly name = 'development';
  private readonly logger = new Logger('DevelopmentPush');

  send(messages: TPushMessage[]): Promise<TPushResult[]> {
    for (const m of messages) this.logger.log(`[dev push] ${m.to}: ${m.title} — ${m.body}`);
    return Promise.resolve(messages.map(() => ({ ok: true as const, ticket: null })));
  }
}
