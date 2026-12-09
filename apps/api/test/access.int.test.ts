import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import {
  createStaff,
  createVerifiedCustomer,
  latestEmail,
  PASSWORD,
  uniqueEmail,
  WEB_ORIGIN,
} from './int-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();
const admin = (agent: ReturnType<typeof request.agent>) => ({
  get: (url: string) => agent.get(url).set('x-fp-client', 'admin'),
  post: (url: string) => agent.post(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  put: (url: string) => agent.put(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
});

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());

describe('staff access control', () => {
  it('customers cannot reach admin endpoints', async () => {
    const { accessToken } = await createVerifiedCustomer(app);
    const res = await request(server())
      .get('/v1/admin/staff')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
    expect(res.body.code).toBe('FORBIDDEN');
    await request(server())
      .get('/v1/admin/dashboard/summary')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('staff permissions apply only to admin-console (STAFF) sessions', async () => {
    const { email } = await createStaff(app, ['SUPER_ADMIN']);
    const customerSession = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'mobile')
      .send({ email, password: PASSWORD })
      .expect(200);
    expect(customerSession.body.user.permissions).toEqual([]);
    await request(server())
      .get('/v1/admin/staff')
      .set('Authorization', `Bearer ${customerSession.body.accessToken}`)
      .expect(403);
  });

  it('roles grant exactly their permissions', async () => {
    const support = admin((await createStaff(app, ['SUPPORT'])).agent);
    await support.get('/v1/admin/customers').expect(200);
    await support.get('/v1/admin/staff').expect(403);
    await support.get('/v1/admin/audit').expect(403);
    await support.get('/v1/admin/dashboard/summary').expect(200);
  });

  it('a super admin invites staff, who sets a password and signs in with the granted role', async () => {
    const superAdmin = admin((await createStaff(app, ['SUPER_ADMIN'])).agent);
    const email = uniqueEmail('invited');
    const invited = await superAdmin
      .post('/v1/admin/staff')
      .send({ email, displayName: 'Jelena', roleCodes: ['KITCHEN_MANAGER'] })
      .expect(201);
    expect(invited.body).toMatchObject({ email, roles: ['KITCHEN_MANAGER'], invitePending: true });

    const { token, row } = await latestEmail(prisma, email, 'staff_invite');
    expect(row.text).toContain('/accept-invite?token=');
    await request(server())
      .post('/v1/auth/accept-invite')
      .send({ token, password: 'kitchen-password-1' })
      .expect(204);

    const login = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'admin')
      .set('Origin', WEB_ORIGIN)
      .send({ email, password: 'kitchen-password-1' })
      .expect(200);
    expect(login.body.user.permissions).toContain('recipes.approve');
    expect(login.body.user.permissions).not.toContain('staff.manage');
    expect(login.body.user.emailVerified).toBe(true);

    const audit = await superAdmin.get('/v1/admin/audit?entityType=User').expect(200);
    expect(
      audit.body.items.some(
        (e: { action: string; entityId: string }) =>
          e.action === 'staff.invited' && e.entityId === invited.body.id,
      ),
    ).toBe(true);
  });

  it('only a super admin can grant SUPER_ADMIN, and nobody can disable themselves', async () => {
    const ops = await prisma.role.findUniqueOrThrow({ where: { code: 'OPERATIONS_MANAGER' } });
    const staffManage = await prisma.permission.findUniqueOrThrow({
      where: { code: 'staff.manage' },
    });
    // A delegated staff manager without SUPER_ADMIN:
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: ops.id, permissionId: staffManage.id } },
      update: {},
      create: { roleId: ops.id, permissionId: staffManage.id },
    });
    try {
      const manager = admin((await createStaff(app, ['OPERATIONS_MANAGER'])).agent);
      const res = await manager
        .post('/v1/admin/staff')
        .send({ email: uniqueEmail(), roleCodes: ['SUPER_ADMIN'] })
        .expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
      await manager
        .post('/v1/admin/staff')
        .send({ email: uniqueEmail(), roleCodes: ['CUSTOMER'] })
        .expect(422);
    } finally {
      await prisma.rolePermission.delete({
        where: { roleId_permissionId: { roleId: ops.id, permissionId: staffManage.id } },
      });
    }

    const self = await createStaff(app, ['SUPER_ADMIN']);
    const me = await admin(self.agent).get('/v1/me').expect(200);
    await admin(self.agent)
      .post(`/v1/admin/staff/${me.body.id}/disable`)
      .send({ reason: 'test' })
      .expect(409);
  });

  it('disabling a staff member ends their sessions and is audited with a reason', async () => {
    const superAdmin = admin((await createStaff(app, ['SUPER_ADMIN'])).agent);
    const target = await createStaff(app, ['DRIVER']);
    const targetMe = await admin(target.agent).get('/v1/me').expect(200);
    await superAdmin.post(`/v1/admin/staff/${targetMe.body.id}/disable`).send({}).expect(422); // reason required
    await superAdmin
      .post(`/v1/admin/staff/${targetMe.body.id}/disable`)
      .send({ reason: 'Prestanak saradnje' })
      .expect(200);
    await admin(target.agent).get('/v1/me').expect(401);
    const entry = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'user.disabled', entityId: targetMe.body.id },
    });
    expect(entry.reason).toBe('Prestanak saradnje');
  });
});

describe('audit log', () => {
  it('is append-only at the database level', async () => {
    const entry = await prisma.auditLog.create({
      data: { action: 'test.entry', entityType: 'Test', actorUserId: null },
    });
    await expect(
      prisma.auditLog.update({ where: { id: entry.id }, data: { reason: 'tamper' } }),
    ).rejects.toThrow();
    await expect(prisma.auditLog.delete({ where: { id: entry.id } })).rejects.toThrow();
  });
});
