import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { sha256Hex } from '../src/common/security/crypto.js';
import { createTestApp } from './helpers.js';
import {
  createVerifiedCustomer,
  latestEmail,
  PASSWORD,
  uniqueEmail,
  WEB_ORIGIN,
} from './int-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());

const register = (email: string, extra: Record<string, unknown> = {}) =>
  request(server())
    .post('/v1/auth/register')
    .send({ email, password: PASSWORD, acceptTerms: true, ...extra });

describe('registration and email verification', () => {
  it('registers, emails a code, allows login before verification, then verifies by code', async () => {
    const email = uniqueEmail();
    const res = await register(email, { displayName: 'Ana' }).expect(202);
    expect(res.body.message).toBeTruthy();

    const { code, token, row } = await latestEmail(prisma, email, 'email_verification');
    expect(code).toMatch(/^\d{6}$/);
    expect(token).toBeTruthy();
    expect(row.html).toContain('verify-email?token=');

    const login = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'mobile')
      .send({ email, password: PASSWORD })
      .expect(200);
    expect(login.body.user.emailVerified).toBe(false);

    await request(server()).post('/v1/auth/verify-email').send({ email, code }).expect(204);
    const me = await request(server())
      .get('/v1/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(me.body).toMatchObject({
      email,
      emailVerified: true,
      displayName: 'Ana',
      roles: ['CUSTOMER'],
      permissions: [],
    });
  });

  it('verifies by link token exactly once', async () => {
    const email = uniqueEmail();
    await register(email).expect(202);
    const { token } = await latestEmail(prisma, email, 'email_verification');
    await request(server()).post('/v1/auth/verify-email').send({ token }).expect(204);
    const again = await request(server()).post('/v1/auth/verify-email').send({ token }).expect(400);
    expect(again.body.code).toBe('TOKEN_INVALID');
  });

  it('rejects expired tokens', async () => {
    const email = uniqueEmail();
    await register(email).expect(202);
    const { token } = await latestEmail(prisma, email, 'email_verification');
    await prisma.verificationToken.update({
      where: { tokenHash: sha256Hex(token!) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await request(server()).post('/v1/auth/verify-email').send({ token }).expect(400);
  });

  it('locks the code after 5 wrong attempts', async () => {
    const email = uniqueEmail();
    await register(email).expect(202);
    const { code } = await latestEmail(prisma, email, 'email_verification');
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      await request(server())
        .post('/v1/auth/verify-email')
        .send({ email, code: wrong })
        .expect(400);
    }
    await request(server()).post('/v1/auth/verify-email').send({ email, code }).expect(400);
  });

  it('does not reveal existing accounts on registration', async () => {
    const email = uniqueEmail();
    const first = await register(email).expect(202);
    const second = await register(email, { password: 'another-password-1' }).expect(202);
    expect(second.body).toEqual(first.body);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
    const notice = await latestEmail(prisma, email);
    expect(notice.row.template).toBe('existing_account');
  });

  it('requires accepting the terms and a 10+ character password', async () => {
    const res = await request(server())
      .post('/v1/auth/register')
      .send({ email: uniqueEmail(), password: 'short', acceptTerms: false })
      .expect(422);
    expect(Object.keys(res.body.fieldErrors).sort()).toEqual(['acceptTerms', 'password']);
  });

  it('normalizes email case', async () => {
    const email = uniqueEmail();
    await register(email.toUpperCase()).expect(202);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });
});

describe('login', () => {
  it('uses one generic error for wrong passwords and unknown accounts', async () => {
    const { email } = await createVerifiedCustomer(app);
    const wrong = await request(server())
      .post('/v1/auth/login')
      .send({ email, password: 'wrong-password-x' })
      .expect(401);
    const unknown = await request(server())
      .post('/v1/auth/login')
      .send({ email: uniqueEmail(), password: 'wrong-password-x' })
      .expect(401);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('locks the account after 10 failures, even for the right password', async () => {
    const { email } = await createVerifiedCustomer(app);
    for (let i = 0; i < 10; i += 1) {
      await request(server())
        .post('/v1/auth/login')
        .send({ email, password: 'wrong-password-x' })
        .expect(401);
    }
    const locked = await request(server())
      .post('/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(429);
    expect(locked.body.code).toBe('RATE_LIMITED');
  });

  it('refuses admin-console login for customers', async () => {
    const { email } = await createVerifiedCustomer(app);
    const res = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'admin')
      .set('Origin', WEB_ORIGIN)
      .send({ email, password: PASSWORD })
      .expect(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

describe('mobile token sessions', () => {
  it('rotates refresh tokens and revokes the session on reuse', async () => {
    const { refreshToken } = await createVerifiedCustomer(app);
    const rotated = await request(server())
      .post('/v1/auth/refresh')
      .set('x-fp-client', 'mobile')
      .send({ refreshToken })
      .expect(200);
    expect(rotated.body.refreshToken).not.toBe(refreshToken);

    // Immediate reuse (two tabs racing) is refused without revoking the session.
    await request(server())
      .post('/v1/auth/refresh')
      .set('x-fp-client', 'mobile')
      .send({ refreshToken })
      .expect(401);
    await request(server())
      .get('/v1/me')
      .set('Authorization', `Bearer ${rotated.body.accessToken}`)
      .expect(200);

    // Reuse after the grace window is treated as theft: the whole session is revoked.
    await prisma.refreshToken.update({
      where: { tokenHash: sha256Hex(refreshToken) },
      data: { usedAt: new Date(Date.now() - 60_000) },
    });
    await request(server())
      .post('/v1/auth/refresh')
      .set('x-fp-client', 'mobile')
      .send({ refreshToken })
      .expect(401);
    await request(server())
      .get('/v1/me')
      .set('Authorization', `Bearer ${rotated.body.accessToken}`)
      .expect(401);
    await request(server())
      .post('/v1/auth/refresh')
      .set('x-fp-client', 'mobile')
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(401);
  });

  it('logout ends the session immediately', async () => {
    const { accessToken, refreshToken } = await createVerifiedCustomer(app);
    await request(server())
      .post('/v1/auth/logout')
      .set('x-fp-client', 'mobile')
      .send({ refreshToken })
      .expect(204);
    await request(server()).get('/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(401);
  });
});

describe('browser cookie sessions', () => {
  it('sets host-only HttpOnly SameSite=Strict cookies and never returns tokens in the body', async () => {
    const { email } = await createVerifiedCustomer(app);
    const agent = request.agent(server());
    const login = await agent
      .post('/v1/auth/login')
      .set('x-fp-client', 'web')
      .set('Origin', WEB_ORIGIN)
      .send({ email, password: PASSWORD })
      .expect(200);
    expect(login.body.accessToken).toBeUndefined();
    const cookies = login.headers['set-cookie'] as unknown as string[];
    expect(
      cookies.some(
        (c) =>
          c.startsWith('fp_at=') &&
          /HttpOnly/i.test(c) &&
          /SameSite=Strict/i.test(c) &&
          !/Domain=/i.test(c),
      ),
    ).toBe(true);
    expect(cookies.some((c) => c.startsWith('fp_rt=') && /Path=\/v1\/auth/.test(c))).toBe(true);

    await agent.get('/v1/me').set('x-fp-client', 'web').expect(200);
    // Without the client header cookies are ignored (bearer-only).
    await agent.get('/v1/me').expect(401);

    await agent
      .post('/v1/auth/refresh')
      .set('x-fp-client', 'web')
      .set('Origin', WEB_ORIGIN)
      .send({})
      .expect(200);
    await agent
      .post('/v1/auth/logout')
      .set('x-fp-client', 'web')
      .set('Origin', WEB_ORIGIN)
      .send({})
      .expect(204);
    await agent.get('/v1/me').set('x-fp-client', 'web').expect(401);
  });

  it('rejects cookie-authenticated unsafe requests from foreign origins (CSRF)', async () => {
    const { email } = await createVerifiedCustomer(app);
    const agent = request.agent(server());
    await agent
      .post('/v1/auth/login')
      .set('x-fp-client', 'web')
      .set('Origin', WEB_ORIGIN)
      .send({ email, password: PASSWORD })
      .expect(200);
    const res = await agent
      .post('/v1/auth/logout-all')
      .set('x-fp-client', 'web')
      .set('Origin', 'https://evil.example')
      .expect(403);
    expect(res.body.code).toBe('FORBIDDEN');
    await agent.post('/v1/auth/logout-all').set('x-fp-client', 'web').expect(403); // no Origin
    await agent.get('/v1/me').set('x-fp-client', 'web').expect(200);
  });
});

describe('password reset and change', () => {
  it('does not reveal unknown emails and resets with a single-use link', async () => {
    const unknown = await request(server())
      .post('/v1/auth/forgot-password')
      .send({ email: uniqueEmail() })
      .expect(202);
    const { email, accessToken } = await createVerifiedCustomer(app);
    const known = await request(server())
      .post('/v1/auth/forgot-password')
      .send({ email })
      .expect(202);
    expect(known.body).toEqual(unknown.body);

    const { token } = await latestEmail(prisma, email, 'password_reset');
    await request(server())
      .post('/v1/auth/reset-password')
      .send({ token, password: 'brand-new-password' })
      .expect(204);
    await request(server())
      .post('/v1/auth/reset-password')
      .send({ token, password: 'brand-new-password2' })
      .expect(400);

    // All sessions end after a reset.
    await request(server()).get('/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(401);
    await request(server()).post('/v1/auth/login').send({ email, password: PASSWORD }).expect(401);
    await request(server())
      .post('/v1/auth/login')
      .send({ email, password: 'brand-new-password' })
      .expect(200);
    // The reset is confirmed by e-mail. (Signing in from another kind of client afterwards also
    // sends a new-device notice, ADR 033.)
    expect((await latestEmail(prisma, email, 'password_changed')).row.template).toBe(
      'password_changed',
    );
  });

  it('changing the password keeps this session and ends the others', async () => {
    const { email, accessToken } = await createVerifiedCustomer(app);
    const other = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'mobile')
      .send({ email, password: PASSWORD })
      .expect(200);
    await request(server())
      .post('/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'not-the-password', newPassword: 'new-password-123' })
      .expect(422);
    await request(server())
      .post('/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: PASSWORD, newPassword: 'new-password-123' })
      .expect(204);
    await request(server()).get('/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(200);
    await request(server())
      .get('/v1/me')
      .set('Authorization', `Bearer ${other.body.accessToken}`)
      .expect(401);
  });
});

describe('profile', () => {
  it('normalizes Serbian phone numbers and stores theme preference', async () => {
    const { accessToken } = await createVerifiedCustomer(app);
    const res = await request(server())
      .patch('/v1/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ phone: '064 123 4567', themeMode: 'DARK', displayName: 'Marko' })
      .expect(200);
    expect(res.body).toMatchObject({
      phoneE164: '+381641234567',
      themeMode: 'DARK',
      displayName: 'Marko',
    });
    const bad = await request(server())
      .patch('/v1/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ phone: '12345' })
      .expect(422);
    expect(bad.body.fieldErrors.phone).toBeTruthy();
  });

  it('lists own sessions and cannot revoke someone else’s', async () => {
    const a = await createVerifiedCustomer(app);
    const b = await createVerifiedCustomer(app);
    const sessions = await request(server())
      .get('/v1/me/sessions')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(200);
    expect(sessions.body).toHaveLength(1);
    expect(sessions.body[0].current).toBe(true);
    const bSessions = await request(server())
      .get('/v1/me/sessions')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .expect(200);
    await request(server())
      .delete(`/v1/me/sessions/${bSessions.body[0].id}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(204);
    await request(server())
      .get('/v1/me')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .expect(200);
  });
});
