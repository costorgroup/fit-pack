import { type INestApplication } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../src/database/prisma.service.js';

export const WEB_ORIGIN = 'http://localhost:3001';
export const PASSWORD = 'correct-horse-battery';

export const uniqueEmail = (prefix = 'user') =>
  `${prefix}-${randomUUID().slice(0, 8)}@int.fitpack.test`;

/** Latest outbox message to an address, with the verification code and first link parsed. */
export const latestEmail = async (prisma: PrismaService, to: string, template?: string) => {
  const row = await prisma.emailOutbox.findFirstOrThrow({
    where: { toEmail: to, ...(template ? { template } : {}) },
    orderBy: { createdAt: 'desc' },
  });
  const text = row.text ?? '';
  return {
    row,
    code: /kod (\d{6})/.exec(text)?.[1],
    token: /token=([A-Za-z0-9_%-]+)/.exec(text)?.[1]
      ? decodeURIComponent(/token=([A-Za-z0-9_%-]+)/.exec(text)![1]!)
      : undefined,
  };
};

/** Registers and verifies a customer; returns mobile tokens. */
export const createVerifiedCustomer = async (app: INestApplication, email = uniqueEmail()) => {
  const server = app.getHttpServer();
  await request(server)
    .post('/v1/auth/register')
    .send({ email, password: PASSWORD, acceptTerms: true })
    .expect(202);
  const prisma = app.get(PrismaService);
  const { code } = await latestEmail(prisma, email, 'email_verification');
  await request(server).post('/v1/auth/verify-email').send({ email, code }).expect(204);
  const login = await request(server)
    .post('/v1/auth/login')
    .set('x-fp-client', 'mobile')
    .send({ email, password: PASSWORD })
    .expect(200);
  return {
    email,
    accessToken: login.body.accessToken as string,
    refreshToken: login.body.refreshToken as string,
    userId: login.body.user.id as string,
  };
};

/** Creates a staff user directly with the given roles and logs in through the admin client. */
export const createStaff = async (app: INestApplication, roleCodes: string[]) => {
  const prisma = app.get(PrismaService);
  const email = uniqueEmail('staff');
  const roles = await prisma.role.findMany({ where: { code: { in: roleCodes } } });
  await prisma.user.create({
    data: {
      email,
      passwordHash: await hash(PASSWORD),
      emailVerifiedAt: new Date(),
      customerProfile: { create: { displayName: 'Test staff' } },
      roles: { create: roles.map((r) => ({ roleId: r.id })) },
    },
  });
  const agent = request.agent(app.getHttpServer());
  await agent
    .post('/v1/auth/login')
    .set('x-fp-client', 'admin')
    .set('Origin', WEB_ORIGIN)
    .send({ email, password: PASSWORD })
    .expect(200);
  return { email, agent };
};
