import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { latestEmail, PASSWORD, uniqueEmail } from './int-helpers.js';
import { opsHelpers } from './ops-helpers.js';
import { INSIDE_DEMO_ZONE, planHelpers } from './plan-helpers.js';

/**
 * Household (ADR 019): a customer adds a person, acts for them with `x-fp-person` on
 * household routes only, sets up both plans and pays for everyone with one hosted payment —
 * each order confirmed, ledgered and refundable on its own; the member's mail goes to the owner.
 */
let app: INestApplication;
let prisma: PrismaService;
const plans = planHelpers(() => app);
const ops = opsHelpers(() => app);

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());

/** The same signed-in session, acting for `personId` on household-scoped routes. */
const actingAs = (owner: Awaited<ReturnType<typeof plans.customer>>, personId: string) => {
  const as = (r: request.Test) =>
    r.set('Authorization', `Bearer ${owner.accessToken}`).set('x-fp-person', personId);
  const server = () => app.getHttpServer();
  return {
    ...owner,
    get: (url: string) => as(request(server()).get(url)),
    post: (url: string, body: object = {}) => as(request(server()).post(url)).send(body),
    put: (url: string, body: object) => as(request(server()).put(url)).send(body),
  };
};

describe('household', () => {
  it('adds a person, plans for them and pays for everyone at once', async () => {
    const owner = await plans.customer();
    const added = (
      await owner
        .post('/v1/me/household/members', { displayName: 'Ana', label: 'Partnerka' })
        .expect(201)
    ).body;
    expect(added.people).toHaveLength(2);
    const memberId = added.people.find((p: { isOwner: boolean }) => !p.isOwner).id as string;

    // Another customer can never act for this person.
    const stranger = await plans.customer();
    await actingAs(stranger, memberId).get('/v1/me/onboarding').expect(404);
    // Non-household routes ignore the header: still the owner.
    const me = (await actingAs(owner, memberId).get('/v1/me').expect(200)).body;
    expect(me.id).toBe(owner.userId);

    // Set up Ana's plan through the owner's session.
    const ana = actingAs(owner, memberId);
    expect((await ana.get('/v1/me/onboarding').expect(200)).body.state).toBe('PROFILE');
    await ana.put('/v1/me/onboarding/steps/profile', { displayName: 'Ana' }).expect(200);
    const address = await ana
      .post('/v1/me/addresses', {
        street: 'Druga',
        houseNumber: '7',
        locationSource: 'USER_PINNED',
        ...INSIDE_DEMO_ZONE,
      })
      .expect(201);
    await ana.put('/v1/me/onboarding/steps/address', { addressId: address.body.id }).expect(200);
    await plans.configure(
      { ...ana, addressId: address.body.id },
      { pkg: 'PART_LD', durationCode: 'W1', allergens: ['MILK'] },
    );
    await plans.configure(owner, { pkg: 'PART_LD', durationCode: 'W1' });
    // Allergens stay per person; the audit shows the owner did it.
    const anaAllergens = await prisma.customerAllergen.count({ where: { userId: memberId } });
    expect(anaAllergens).toBe(1);
    expect(await prisma.customerAllergen.count({ where: { userId: owner.userId } })).toBe(0);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'customer.allergens.update', entityId: memberId },
    });
    expect(audit.actorUserId).toBe(owner.userId);

    const anaQuote = (await ana.post('/v1/me/onboarding/quote').expect(201)).body;
    const ownQuote = (await owner.post('/v1/me/onboarding/quote').expect(201)).body;

    // One payment for both.
    const key = `hh-${Date.now()}`;
    const group = (
      await request(app.getHttpServer())
        .post('/v1/checkouts/household')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .set('Idempotency-Key', key)
        .send({
          items: [{ quoteId: ownQuote.id }, { personId: memberId, quoteId: anaQuote.id }],
          paymentMethod: 'CARD',
          acceptTerms: true,
        })
        .expect(201)
    ).body;
    expect(group.orders).toHaveLength(2);
    const total = (Number(ownQuote.totalAmount) + Number(anaQuote.totalAmount)).toFixed(2);
    expect(group.payment.amount).toBe(total);
    expect(group.payment.redirectUrl).toContain('group=');
    // Replays return the same group.
    const replay = (
      await request(app.getHttpServer())
        .post('/v1/checkouts/household')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .set('Idempotency-Key', key)
        .send({
          items: [{ quoteId: ownQuote.id }, { personId: memberId, quoteId: anaQuote.id }],
          paymentMethod: 'CARD',
          acceptTerms: true,
        })
        .expect(201)
    ).body;
    expect(replay.payment.groupId).toBe(group.payment.groupId);

    await request(app.getHttpServer())
      .post(`/v1/dev/payments/group/${group.payment.groupId}/complete`)
      .send({ outcome: 'SUCCESS' })
      .expect(200);
    const after = (
      await request(app.getHttpServer())
        .get(`/v1/checkouts/household/${group.payment.groupId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200)
    ).body;
    expect(after.payment.status).toBe('PAID');
    expect(after.orders.map((o: { paymentStatus: string }) => o.paymentStatus)).toEqual([
      'PAID',
      'PAID',
    ]);
    // Each person has their own active plan and their own capture.
    for (const userId of [owner.userId, memberId]) {
      expect(await prisma.subscription.count({ where: { userId, status: 'ACTIVE' } })).toBe(1);
    }
    const captures = await prisma.financialLedgerEntry.findMany({
      where: { orderId: { in: group.orders.map((o: { id: string }) => o.id) }, type: 'CAPTURE' },
    });
    expect(captures).toHaveLength(2);
    // Ana has no mailbox: her plan e-mail went to the owner.
    const mail = await prisma.emailOutbox.findFirstOrThrow({
      where: { userId: memberId },
      orderBy: { createdAt: 'desc' },
    });
    expect(mail.toEmail).toBe(owner.email);

    // A refund to the card for Ana's order goes against the group payment.
    const staff = await ops.staff(['SUPER_ADMIN']);
    const anaOrder = group.orders.find((o: { id: string }) =>
      captures.some((c) => c.orderId === o.id),
    );
    const anaOrderId = (
      await prisma.order.findFirstOrThrow({ where: { userId: memberId, quoteId: anaQuote.id } })
    ).id;
    expect(anaOrder).toBeTruthy();
    const refund = (
      await staff
        .post(`/v1/admin/orders/${anaOrderId}/refunds`, {
          amount: '100.00',
          method: 'ORIGINAL_PAYMENT',
          reason: 'Delimičan povraćaj',
        })
        .expect(201)
    ).body;
    expect(refund.status).toBe('SUCCEEDED');

    // Ana's plan is active: she can not be removed yet; the export includes her.
    await owner.post('/v1/me/household/members', { displayName: 'Mila' }).expect(201);
    const overview = (await owner.get('/v1/me/household').expect(200)).body;
    expect(overview.people.find((p: { id: string }) => p.id === memberId).hasActivePlan).toBe(true);
    const removal = await request(app.getHttpServer())
      .delete(`/v1/me/household/members/${memberId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(409);
    expect(removal.body.code).toBe('CONFLICT');
    const exported = (await owner.get('/v1/me/data-export').expect(200)).body;
    expect(exported.household).toHaveLength(2);
  });

  it('copies data from another person and lets a member take over their own profile', async () => {
    const owner = await plans.customer();
    const milk = await prisma.allergen.findFirstOrThrow({ where: { code: 'MILK' } });
    const ingredient = await prisma.ingredient.findFirstOrThrow({ where: { isActive: true } });
    await prisma.customerAllergen.create({ data: { userId: owner.userId, allergenId: milk.id } });
    await prisma.customerExcludedIngredient.create({
      data: { userId: owner.userId, ingredientId: ingredient.id },
    });

    // Adding Ana takes over the owner's address, foods to avoid and (as a suggestion) allergens.
    const added = (
      await owner
        .post('/v1/me/household/members', {
          displayName: 'Sara',
          copy: ['ADDRESS', 'FOOD_PREFERENCES', 'ALLERGENS'],
        })
        .expect(201)
    ).body;
    const ana = added.people.find((p: { isOwner: boolean }) => !p.isOwner);
    expect(ana.address).toContain('Test 1');
    expect(ana.allergensDeclared).toBe(false);
    expect(ana.onboardingState).toBe('NOT_STARTED');
    const anaAddresses = await prisma.customerAddress.findMany({ where: { userId: ana.id } });
    expect(anaAddresses).toHaveLength(1);
    expect(anaAddresses[0]!.isDefault).toBe(true);
    expect(await prisma.customerAllergen.count({ where: { userId: ana.id } })).toBe(1);
    expect(await prisma.customerExcludedIngredient.count({ where: { userId: ana.id } })).toBe(1);
    // The allergen answer itself is never copied: Ana still has to give it.
    const anaProfile = await prisma.customerProfile.findUniqueOrThrow({
      where: { userId: ana.id },
    });
    expect(anaProfile.allergenDeclaration).toBeNull();
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'household.copy', entityId: ana.id },
    });
    expect(audit.actorUserId).toBe(owner.userId);

    // Copying the same address again does not duplicate it.
    await owner
      .post('/v1/me/household/copy', { toPersonId: ana.id, parts: ['ADDRESS'] })
      .expect(201);
    expect(await prisma.customerAddress.count({ where: { userId: ana.id } })).toBe(1);
    // Someone else's person can never be a source; the same person can not copy to itself.
    const stranger = await plans.customer();
    await owner
      .post('/v1/me/household/copy', {
        fromPersonId: stranger.userId,
        toPersonId: ana.id,
        parts: ['ADDRESS'],
      })
      .expect(404);
    await owner.post('/v1/me/household/copy', { toPersonId: null, parts: ['ADDRESS'] }).expect(409);
    // Once a person answered the allergen question, nobody else's allergens are copied over it.
    await prisma.customerProfile.update({
      where: { userId: ana.id },
      data: { allergenDeclaration: 'NONE' },
    });
    await owner
      .post('/v1/me/household/copy', { toPersonId: ana.id, parts: ['ALLERGENS'] })
      .expect(409);

    // Invite: never to the owner's own address; one invitation per minute.
    await owner
      .post(`/v1/me/household/members/${ana.id}/invite`, { email: owner.email })
      .expect(409);
    const anaEmail = uniqueEmail('ana');
    const invited = (
      await owner.post(`/v1/me/household/members/${ana.id}/invite`, { email: anaEmail }).expect(201)
    ).body;
    expect(invited.people.find((p: { id: string }) => p.id === ana.id).invite.email).toBe(anaEmail);
    await owner.post(`/v1/me/household/members/${ana.id}/invite`, { email: anaEmail }).expect(429);
    // The link goes to Ana's own address, not redirected to the owner.
    const { token, row } = await latestEmail(prisma, anaEmail, 'household_invite');
    expect(row.userId).toBeNull();
    expect(row.text).toContain('household-claim?token=');
    const server = () => app.getHttpServer();
    const info = (
      await request(server()).get('/v1/auth/household-claim').query({ token }).expect(200)
    ).body;
    expect(info).toMatchObject({ memberName: 'Sara', email: anaEmail });

    // An address that already has an account is refused, and the link stays usable.
    const mila = (
      await owner.post('/v1/me/household/members', { displayName: 'Mila' }).expect(201)
    ).body.people.find((p: { displayName: string }) => p.displayName === 'Mila');
    await owner
      .post(`/v1/me/household/members/${mila.id}/invite`, { email: stranger.email })
      .expect(201);
    const milaLink = await latestEmail(prisma, stranger.email, 'household_invite');
    const taken = await request(server())
      .post('/v1/auth/household-claim')
      .send({ token: milaLink.token, password: PASSWORD, acceptTerms: true })
      .expect(409);
    expect(taken.body.code).toBe('CONFLICT');
    await request(server())
      .get('/v1/auth/household-claim')
      .query({ token: milaLink.token })
      .expect(200);

    // Ana takes over: same profile, her own login, no longer in the owner's household.
    await request(server())
      .post('/v1/auth/household-claim')
      .send({ token, password: PASSWORD, acceptTerms: false })
      .expect(422);
    await request(server())
      .post('/v1/auth/household-claim')
      .send({ token, password: PASSWORD, acceptTerms: true })
      .expect(204);
    await request(server())
      .post('/v1/auth/household-claim')
      .send({ token, password: PASSWORD, acceptTerms: true })
      .expect(400);
    const claimed = await prisma.user.findUniqueOrThrow({ where: { id: ana.id } });
    expect(claimed).toMatchObject({ email: anaEmail, managedById: null });
    expect(claimed.emailVerifiedAt).toBeTruthy();
    const after = (await owner.get('/v1/me/household').expect(200)).body;
    expect(after.people).toHaveLength(2);
    expect(after.people.some((p: { id: string }) => p.id === ana.id)).toBe(false);
    await actingAs(owner, ana.id).get('/v1/me/onboarding').expect(404);
    const notice = await latestEmail(prisma, owner.email, 'household_claimed');
    expect(notice.row.subject).toContain('Sara');

    const login = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'mobile')
      .send({ email: anaEmail, password: PASSWORD })
      .expect(200);
    expect(login.body.user.id).toBe(ana.id);
    const addresses = await request(server())
      .get('/v1/me/addresses')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(addresses.body).toHaveLength(1);
    // From now on her e-mail reaches her own mailbox.
    await request(server()).post('/v1/auth/forgot-password').send({ email: anaEmail }).expect(202);
    expect((await latestEmail(prisma, anaEmail, 'password_reset')).row.userId).toBe(ana.id);
  });
});
