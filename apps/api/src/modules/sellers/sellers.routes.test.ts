import { ROLES } from '@samepins/db';
import { ONBOARDED } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { agreementId, newAdult, newSeller, startSelling, statusOf } from '../../test/sellers';
import { newMember, startTestApp, type TestApp } from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

describe('someone who has not started selling', () => {
  it('has no seller account, and learns that this is only a test', async () => {
    const { visitor } = await newMember(app);

    expect(await statusOf(visitor)).toEqual({ isTest: true, account: null });
  });

  it('cannot go on at Stripe', async () => {
    const { visitor } = await newMember(app);

    const response = await visitor.post('/api/v1/seller/onboarding-link').send({ locale: 'en' });

    expect(response.body).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('must sign in first', async () => {
    const visitor = app.visitor();

    expect((await visitor.get('/api/v1/seller')).status).toBe(401);
    expect((await startSelling(visitor)).status).toBe(401);
  });
});

describe('starting to sell', () => {
  it("opens a Stripe account and leads there, and back to the seller's language", async () => {
    const { visitor } = await newAdult(app);

    const response = await startSelling(visitor, {
      agreementTextId: await agreementId(visitor, 'es'),
      locale: 'es',
    });

    const { onboardingUrl } = response.body as { onboardingUrl: string };
    expect(new URL(onboardingUrl).searchParams.get('back')).toBe('http://samepins.test/es/sell');
    expect(await statusOf(visitor)).toEqual({
      isTest: true,
      account: { onboardingStatus: 'action_needed', chargesEnabled: false, payoutsEnabled: false },
    });
  });

  it('keeps which agreement was accepted, and when', async () => {
    const { visitor, userId } = await newSeller(app);

    const [row] = await app.database.query(
      ROLES.app,
      'SELECT * FROM app.seller_accounts WHERE user_id = $1',
      [userId],
    );

    expect(row).toMatchObject({
      livemode: false,
      seller_type: 'private',
      agreement_text_id: await agreementId(visitor),
      agreement_accepted_at: expect.any(Date) as Date,
    });
  });

  it('twice, or at the same time, ends with one Stripe account', async () => {
    const { visitor } = await newAdult(app);

    const answers = await Promise.all([startSelling(visitor), startSelling(visitor)]);
    const again = await startSelling(visitor);

    const accounts = [...answers, again].map(
      ({ body }) => new URL((body as { onboardingUrl: string }).onboardingUrl).pathname,
    );
    expect(new Set(accounts).size).toBe(1);
  });

  it("opens the Stripe account in the seller's country, for good", async () => {
    const { visitor } = await newAdult(app);

    await startSelling(visitor, { country: 'NO' });
    await startSelling(visitor, { country: 'ES' });

    const { id } = (await visitor.get('/api/v1/me')).body as { id: string };
    const [row] = await app.database.query(
      ROLES.app,
      'SELECT country FROM app.seller_accounts WHERE user_id = $1',
      [id],
    );
    expect(row).toEqual({ country: 'NO' });
    expect(app.services.stripe.opened).toContainEqual({ userId: id, country: 'NO' });
  });

  it('can correct the country as long as Stripe has opened no account', async () => {
    const { visitor } = await newAdult(app);
    const { stripe } = app.services;
    vi.spyOn(stripe, 'createAccount').mockRejectedValueOnce(new Error('Stripe is down'));

    const failed = await startSelling(visitor, { country: 'SE' });
    const corrected = await startSelling(visitor, { country: 'ES' });

    expect([failed.status, corrected.status]).toEqual([500, 200]);
    expect(stripe.opened.at(-1)).toMatchObject({ country: 'ES' });
  });

  it.each([
    ['outside the EEA', 'US'],
    ['where Stripe opens no accounts', 'IS'],
  ])('is refused in a country %s', async (_why, country) => {
    const { visitor } = await newAdult(app);

    const response = await startSelling(visitor, { country });

    expect(response.body).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    expect((await statusOf(visitor)).account).toBeNull();
  });

  it.each([
    ['a business', { sellerType: 'business' }, 422, 'BUSINESS_NOT_AVAILABLE'],
    ['another text', { agreementTextId: randomUUID() }, 409, 'AGREEMENT_CHANGED'],
  ])('is refused with %s', async (_what, change, status, code) => {
    const { visitor } = await newAdult(app);

    const response = await startSelling(visitor, change);

    expect(response.body).toMatchObject({ status, code });
    expect((await statusOf(visitor)).account).toBeNull();
  });

  it('is refused with the Terms instead of the seller agreement', async () => {
    const { visitor } = await newAdult(app);

    const response = await startSelling(visitor, { agreementTextId: app.termsTextId });

    expect(response.body).toMatchObject({ status: 409, code: 'AGREEMENT_CHANGED' });
  });

  it('is only for adults, and only once they gave their birth date', async () => {
    const { visitor } = await newMember(app);
    const without = await startSelling(visitor);
    await visitor.put('/api/v1/me/birth-date').send({ birthDate: '2010-06-01' });
    const tooYoung = await startSelling(visitor);

    expect(without.body).toMatchObject({ status: 403, code: 'AGE_REQUIRED' });
    expect(tooYoung.body).toMatchObject({ status: 403, code: 'AGE_REQUIRED' });
  });
});

describe('a seller', () => {
  it('sees that they can take payments as soon as Stripe says so', async () => {
    const { visitor, accountId } = await newSeller(app);
    app.services.stripe.accounts.set(accountId, ONBOARDED);

    expect((await statusOf(visitor)).account).toEqual(ONBOARDED);
  });

  it('goes on at Stripe with the same account', async () => {
    const { visitor, accountId } = await newSeller(app);

    const response = await visitor.post('/api/v1/seller/onboarding-link').send({ locale: 'fr' });

    const { onboardingUrl } = response.body as { onboardingUrl: string };
    expect(onboardingUrl).toContain(accountId);
    expect(new URL(onboardingUrl).searchParams.get('back')).toBe('http://samepins.test/fr/sell');
  });
});

describe('after the switch to real money', () => {
  it('a test seller is not a seller, and nothing works without a live key', async () => {
    const live = await startTestApp({ sellerMode: 'live' });
    const { visitor } = await newAdult(live);

    const status = await visitor.get('/api/v1/seller');
    const start = await startSelling(visitor);
    await live.stop();

    expect(status.body).toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE' });
    expect(start.body).toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE' });
  });

  it('a demo account still only sells in test mode', async () => {
    const live = await startTestApp({ sellerMode: 'live', hasLiveKey: true });
    const { visitor } = await newAdult(live);
    const ordinary = await statusOf(visitor);
    await live.database.query(ROLES.owner, 'UPDATE app.profiles SET is_demo = true');

    await startSelling(visitor);
    const demo = await statusOf(visitor);
    const rows = await live.database.query(ROLES.app, 'SELECT livemode FROM app.seller_accounts');
    await live.stop();

    expect(ordinary.isTest).toBe(false);
    expect(demo.isTest).toBe(true);
    expect(rows).toEqual([{ livemode: false }]);
  });
});
