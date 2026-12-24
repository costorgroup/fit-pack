import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { createStaff, WEB_ORIGIN } from './int-helpers.js';

/** Testimonials and English texts of the public site (ADR 044). */

let app: INestApplication;
let prisma: PrismaService;
type TAgent = Awaited<ReturnType<typeof createStaff>>['agent'];
let agent: TAgent;
const server = () => app.getHttpServer();
const send = (method: 'post' | 'put' | 'delete', url: string) =>
  agent[method](url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN);

const URL = '/v1/admin/content/testimonials';
const author = `Test kupac ${Date.now().toString(36)}`;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  agent = (await createStaff(app, ['SUPER_ADMIN'])).agent;
});
afterAll(async () => {
  await prisma?.testimonial.deleteMany({ where: { authorName: author } });
  await app?.close();
});

const published = async () =>
  (await request(server()).get('/v1/public/testimonials').expect(200)).body.filter(
    (t: { authorName: string }) => t.authorName === author,
  );

describe('testimonials', () => {
  it('publishes a statement only with the consent of the customer', async () => {
    const body = {
      authorName: author,
      quote: 'Obroci stižu na vreme.',
      quoteEn: '  ',
      consentConfirmed: false,
      sortOrder: 0,
      isPublished: true,
    };
    await send('post', URL).send(body).expect(422);
    // The database refuses it as well, whatever writes to it.
    const { consentConfirmed, isPublished, authorName, quote } = body;
    await expect(
      prisma.testimonial.create({ data: { authorName, quote, consentConfirmed, isPublished } }),
    ).rejects.toThrow();
    expect(await published()).toEqual([]);

    await send('post', URL).send({ ...body, consentConfirmed: true });
    const [statement] = await published();
    expect(statement).toMatchObject({ quote: body.quote, quoteEn: null });
    expect(statement).not.toHaveProperty('consentConfirmed');

    await send('delete', `${URL}/${statement.id}`);
    expect(await published()).toEqual([]);
  });

  it('is closed to visitors', async () => {
    await request(server()).get(URL).expect(401);
  });
});

describe('contact channels (ADR 045)', () => {
  const CONTACT = '/v1/admin/content/contact';
  const EMPTY = {
    supportPhone: '',
    supportEmail: '',
    viberPhone: '',
    whatsappPhone: '',
    instagramUrl: '',
    facebookUrl: '',
    tiktokUrl: '',
    appStoreUrl: '',
    playStoreUrl: '',
  };
  const shown = async () => (await request(server()).get('/v1/public/brand').expect(200)).body;

  it('appear on the site as typed, disappear when emptied and only link to their own network', async () => {
    const before = await prisma.publicBrandSetting.findUniqueOrThrow({ where: { key: 'default' } });
    try {
      for (const wrong of [
        { supportPhone: 'nije broj' },
        { instagramUrl: 'https://example.com/instagram.com' },
        { facebookUrl: 'javascript:alert(1)' },
        { appStoreUrl: 'https://play.google.com/store/apps/details?id=x' },
      ])
        await send('put', CONTACT)
          .send({ ...EMPTY, ...wrong })
          .expect(422);
      const values = {
        ...EMPTY,
        supportPhone: '+381 00 000 000',
        viberPhone: '+381 00 000 001',
        instagramUrl: 'https://www.instagram.com/primer',
      };
      await send('put', CONTACT).send(values).expect(200);
      expect(await shown()).toMatchObject({
        supportPhone: values.supportPhone,
        viberPhone: values.viberPhone,
        whatsappPhone: null,
        instagramUrl: values.instagramUrl,
        facebookUrl: null,
      });
      await send('put', CONTACT).send(EMPTY).expect(200);
      expect(await shown()).toMatchObject({ supportPhone: null, instagramUrl: null });
    } finally {
      const { supportPhone, supportEmail, viberPhone, whatsappPhone } = before;
      const { instagramUrl, facebookUrl, tiktokUrl, appStoreUrl, playStoreUrl } = before;
      await prisma.publicBrandSetting.update({
        where: { key: 'default' },
        data: {
          supportPhone,
          supportEmail,
          viberPhone,
          whatsappPhone,
          instagramUrl,
          facebookUrl,
          tiktokUrl,
          appStoreUrl,
          playStoreUrl,
        },
      });
    }
  });
});

describe('English texts', () => {
  it('are published next to the Serbian ones', async () => {
    const faq = (await request(server()).get('/v1/public/faq').expect(200)).body;
    expect(faq.length).toBeGreaterThan(0);
    for (const entry of faq) {
      expect(entry.questionEn).toBeTruthy();
      expect(entry.answerEn).toBeTruthy();
    }
  });
});
