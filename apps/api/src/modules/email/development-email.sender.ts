import { Logger } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type IEmailSender, type TOutgoingEmail } from './email-sender.js';
import { resolveFromRepoRoot } from './repo-root.js';

/**
 * Development only: never delivers mail. Writes each message to DEV_MAILBOX_DIR and logs the
 * first link so flows can be completed locally. Bodies stay in the outbox for the dev mailbox.
 */
export class DevelopmentEmailSender implements IEmailSender {
  readonly name = 'development';
  readonly redactAfterSend = false;
  private readonly logger = new Logger('DevMailbox');
  private readonly dir: string;

  constructor(dir: string) {
    this.dir = resolveFromRepoRoot(dir);
  }

  async send(email: TOutgoingEmail): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const safeTo = email.to.replace(/[^a-z0-9@._-]/gi, '_');
    const file = join(this.dir, `${new Date().toISOString().replace(/[:.]/g, '-')}_${safeTo}.html`);
    await writeFile(file, email.html, 'utf8');
    const link = /https?:\/\/\S+/.exec(email.text)?.[0];
    this.logger.log(`"${email.subject}" → ${email.to}${link ? ` · ${link}` : ''}`);
  }
}
