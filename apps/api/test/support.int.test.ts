import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { inboundSignature } from '../src/modules/support/support.controller.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer } from './int-helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

const SECRET = 'test-inbound-email-secret-0123456789abcdef';
let app: INestApplication;
let prisma: PrismaService;
let support: TStaff & { userId: string };
let kitchen: TStaff & { userId: string };
const ops = opsHelpers(() => app);
const server = () => app.getHttpServer();

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } }, [], {
    INBOUND_EMAIL_SECRET: SECRET,
    SUPPORT_EMAIL_FROM: 'FitPack podrška <podrska@fitpack.rs>',
  });
  prisma = app.get(PrismaService);
  support = await ops.staff(['SUPPORT']);
  kitchen = await ops.staff(['KITCHEN_MANAGER']);
});
afterAll(async () => app?.close());

/** What the Cloudflare Email Worker sends. */
const inbound = (body: object, opts: { secret?: string; at?: number } = {}) => {
  const raw = JSON.stringify(body);
  const timestamp = String(Math.floor((opts.at ?? Date.now()) / 1000));
  return request(server())
    .post('/v1/inbound/email')
    .set('content-type', 'application/json')
    .set('x-fp-timestamp', timestamp)
    .set('x-fp-signature', inboundSignature(opts.secret ?? SECRET, timestamp, raw))
    .send(raw);
};

const customerClient = async () => {
  const c = await createVerifiedCustomer(app);
  const as = (r: request.Test) => r.set('Authorization', `Bearer ${c.accessToken}`);
  return {
    email: c.email,
    get: (u: string) => as(request(server()).get(u)),
    post: (u: string, body: object = {}) => as(request(server()).post(u)).send(body),
  };
};

describe('support inbox (ADR 032)', () => {
  it('only accepts signed, fresh requests from the Email Worker', async () => {
    const mail = { from: 'a@example.com', to: 'podrska@fitpack.rs', subject: 'x', text: 'y' };
    await inbound(mail, { secret: 'wrong-secret-0123456789abcdef0123456789' }).expect(401);
    await inbound(mail, { at: Date.now() - 10 * 60_000 }).expect(401);
    await request(server()).post('/v1/inbound/email').send(mail).expect(401);
  });

  it('e-mail → thread linked to the customer → answer by e-mail → reply continues the thread', async () => {
    const c = await customerClient();
    const first = `<${randomUUID()}@mail.example>`;
    const created = await inbound({
      from: c.email.toUpperCase(),
      fromName: 'Ana Kupac',
      to: 'podrska@fitpack.rs',
      subject: 'Fwd: Kutija nije stigla',
      text: 'Juče nisam dobila ručak.',
      messageId: first,
      attachments: ['racun.pdf'],
    }).expect(200);
    expect(created.body.result).toBe('created');
    const number = created.body.number as number;
    expect(number).toBeGreaterThanOrEqual(1001);
    // The same e-mail twice (Worker retry) is stored once.
    expect(
      (
        await inbound({
          from: c.email,
          to: 'podrska@fitpack.rs',
          subject: 'Fwd: Kutija nije stigla',
          text: 'Juče nisam dobila ručak.',
          messageId: first,
        }).expect(200)
      ).body.result,
    ).toBe('duplicate');

    const list = (await support.get('/v1/admin/support/threads').expect(200)).body as {
      id: string;
      number: number;
      unanswered: boolean;
      customer: { name: string } | null;
      subject: string;
    }[];
    const row = list.find((t) => t.number === number)!;
    expect(row).toMatchObject({ unanswered: true, subject: 'Kutija nije stigla' });
    expect(row.customer).not.toBeNull();

    // Our answer goes out from podrska@ as a reply to the customer's message.
    const answered = (
      await support
        .post(`/v1/admin/support/threads/${row.id}/reply`, {
          text: 'Izvinite! Danas šaljemo novu kutiju.',
        })
        .expect(201)
    ).body;
    expect(answered).toMatchObject({ status: 'WAITING_CUSTOMER', unanswered: false });
    const mail = await prisma.emailOutbox.findFirstOrThrow({
      where: { toEmail: c.email, template: 'support_reply' },
    });
    expect(mail.subject).toBe(`Re: Kutija nije stigla [#S-${number}]`);
    expect(mail.fromAddress).toBe('FitPack podrška <podrska@fitpack.rs>');
    const headers = mail.headers as Record<string, string>;
    expect(headers['In-Reply-To']).toBe(first);
    expect(headers['Message-ID']).toMatch(/^<support\..+@fitpack\.rs>$/);

    // The customer's reply (quoting ours) lands in the same thread, without the quote.
    const again = await inbound({
      from: c.email,
      to: 'podrska@fitpack.rs',
      subject: `Re: Kutija nije stigla [#S-${number}]`,
      text: `Hvala, stiglo je.\n\nOn Tue, FitPack podrška <podrska@fitpack.rs> wrote:\n> Izvinite!`,
      messageId: `<${randomUUID()}@mail.example>`,
      inReplyTo: headers['Message-ID'],
    }).expect(200);
    expect(again.body).toEqual({ result: 'appended', number });
    const thread = (await support.get(`/v1/admin/support/threads/${row.id}`).expect(200)).body;
    expect(thread.status).toBe('OPEN');
    expect(thread.messages.map((m: { kind: string }) => m.kind)).toEqual([
      'INBOUND',
      'OUTBOUND',
      'INBOUND',
    ]);
    expect(thread.messages[2].text).toBe('Hvala, stiglo je.');
    expect(thread.messages[0].attachments).toEqual(['racun.pdf']);
    expect(thread.customerDetails.email).toBe(c.email);

    // An internal note stays in the admin; the customer sees the conversation in the app.
    await support
      .post(`/v1/admin/support/threads/${row.id}/notes`, { text: 'Proveriti sa vozačem.' })
      .expect(201);
    const mine = (await c.get(`/v1/me/support/threads/${row.id}`).expect(200)).body;
    expect(mine.messages).toHaveLength(3);
    expect(mine.messages.map((m: { fromUs: boolean }) => m.fromUs)).toEqual([false, true, false]);
  });

  it('a foreign sender quoting the reference starts a new thread; auto-replies are ignored', async () => {
    const c = await customerClient();
    const own = await inbound({
      from: c.email,
      to: 'podrska@fitpack.rs',
      subject: 'Pitanje',
      text: 'Da li dostavljate nedeljom?',
      messageId: `<${randomUUID()}@mail.example>`,
    }).expect(200);
    const stranger = await inbound({
      from: `neko-${randomUUID().slice(0, 6)}@example.com`,
      to: 'podrska@fitpack.rs',
      subject: `Re: Pitanje [#S-${own.body.number}]`,
      text: 'Ubacujem se.',
      messageId: `<${randomUUID()}@mail.example>`,
    }).expect(200);
    expect(stranger.body.result).toBe('created');
    expect(stranger.body.number).not.toBe(own.body.number);

    const away = await inbound({
      from: c.email,
      to: 'podrska@fitpack.rs',
      subject: 'Automatski odgovor: odsutna sam',
      text: 'Odsutna do ponedeljka.',
      automatic: true,
    }).expect(200);
    expect(away.body.result).toBe('ignored');
  });

  it('customers write from the app; only support staff see the inbox', async () => {
    const c = await customerClient();
    const t = (
      await c
        .post('/v1/me/support/threads', { subject: 'Promena adrese', text: 'Selim se 5.12.' })
        .expect(201)
    ).body;
    expect(t).toMatchObject({ subject: 'Promena adrese', status: 'OPEN', answered: false });
    const thread = (await support.get(`/v1/admin/support/threads/${t.id}`).expect(200)).body;
    expect(thread.channel).toBe('APP');
    await support.patch(`/v1/admin/support/threads/${t.id}`, { status: 'RESOLVED' }).expect(200);
    await c.post(`/v1/me/support/threads/${t.id}/messages`, { text: 'Još nešto…' }).expect(201);
    expect((await support.get(`/v1/admin/support/threads/${t.id}`).expect(200)).body.status).toBe(
      'OPEN',
    );
    await kitchen.get('/v1/admin/support/threads').expect(403);
    // Another customer cannot read it.
    const other = await customerClient();
    await other.get(`/v1/me/support/threads/${t.id}`).expect(404);
  });

  it('the contact form on the website opens a thread that is never tied to an account', async () => {
    const c = await customerClient();
    const contact = (body: object) => request(server()).post('/v1/public/contact').send(body);
    const message = { name: 'Ana Kupac', email: c.email, phone: '', message: 'Radite li subotom?' };
    const threads = () => prisma.supportThread.findMany({ where: { channel: 'WEB' } });
    const before = (await threads()).length;

    await contact({ ...message, email: 'nije-adresa' }).expect(422);
    // A filled hidden field means a bot: it sees success, nothing is stored.
    await contact({ ...message, website: 'https://spam.example' }).expect(200);
    expect(await threads()).toHaveLength(before);

    expect((await contact(message).expect(200)).body).toEqual({ received: true });
    const created = (await threads()).find((t) => t.subject === 'Poruka sa sajta: Ana Kupac')!;
    // Anyone can type any address, so the customer must not see it among their own messages.
    await c.get(`/v1/me/support/threads/${created.id}`).expect(404);
    const inbox = (await support.get(`/v1/admin/support/threads/${created.id}`).expect(200)).body;
    expect(inbox).toMatchObject({ channel: 'WEB', status: 'OPEN' });
    expect(JSON.stringify(inbox)).toContain('Radite li subotom?');
  });
});
