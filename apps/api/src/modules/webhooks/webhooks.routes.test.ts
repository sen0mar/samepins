import { ROLES } from '@samepins/db';
import { captureLines, ONBOARDED } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../shared/errors';
import { createLogger } from '../../shared/logger';
import { WEBHOOK_SECRET } from '../../test/app-deps';
import { newSeller, statusOf } from '../../test/sellers';
import { startTestApp, type TestApp } from '../../test/sign-in-app';

const log = captureLines();
let app: TestApp;

beforeAll(async () => {
  app = await startTestApp({ logger: createLogger('info', log.stream) });
});

afterAll(async () => {
  await app.stop();
});

const newEvent = (change: Record<string, unknown> = {}) => ({
  id: `evt_${randomUUID()}`,
  object: 'event',
  type: 'account.updated',
  account: 'acct_nobody',
  livemode: false,
  created: Math.floor(Date.now() / 1000),
  data: { object: { email: 'secret-person@example.com' } },
  ...change,
});

/** As Stripe sends it: signed, from no page of ours. */
function send(event: object, { mode = 'test', secret = WEBHOOK_SECRET } = {}) {
  const payload = JSON.stringify(event);

  return app
    .visitor()
    .post(`/api/webhooks/stripe/${mode}`)
    .set({
      Origin: '',
      'Content-Type': 'application/json',
      'Stripe-Signature': Stripe.webhooks.generateTestHeaderString({ payload, secret }),
    })
    .send(payload);
}

const stored = (id: string) =>
  app.database.query(ROLES.app, 'SELECT * FROM app.stripe_events WHERE id = $1', [id]);

const flagsOf = async (userId: string) =>
  (
    await app.database.query(
      ROLES.app,
      `SELECT stripe_account_id, onboarding_status, charges_enabled, payouts_enabled
       FROM app.seller_accounts WHERE user_id = $1`,
      [userId],
    )
  )[0];

describe('news about a seller', () => {
  it('changes what they can do, from what Stripe says now', async () => {
    const { userId, accountId } = await newSeller(app);
    app.services.stripe.accounts.set(accountId, ONBOARDED);

    const response = await send(newEvent({ account: accountId }));

    expect(response.status).toBe(200);
    expect(await flagsOf(userId)).toMatchObject({
      onboarding_status: 'complete',
      charges_enabled: true,
      payouts_enabled: true,
    });
  });

  it('counts once, however often Stripe sends it', async () => {
    const { userId, accountId } = await newSeller(app);
    const event = newEvent({ account: accountId });
    await send(event);
    app.services.stripe.accounts.set(accountId, ONBOARDED);

    const again = await send(event);

    expect(again.status).toBe(200);
    expect(await flagsOf(userId)).toMatchObject({ charges_enabled: false });
    expect(await stored(event.id)).toHaveLength(1);
  });

  it('stops their sales when they disconnect, and lets them start again', async () => {
    const { visitor, userId, accountId } = await newSeller(app);
    app.services.stripe.accounts.set(accountId, ONBOARDED);
    await send(newEvent({ account: accountId }));
    app.services.stripe.accounts.delete(accountId);

    await send(newEvent({ account: accountId, type: 'account.application.deauthorized' }));

    expect(await flagsOf(userId)).toEqual({
      stripe_account_id: null,
      onboarding_status: 'not_started',
      charges_enabled: false,
      payouts_enabled: false,
    });

    await visitor.post('/api/v1/seller/onboarding-link').send({ locale: 'en' });
    expect((await statusOf(visitor)).account).toMatchObject({ onboardingStatus: 'action_needed' });
  });

  it('never replaces a newer answer of Stripe with an older one', async () => {
    const { userId, accountId } = await newSeller(app);
    app.services.stripe.accounts.set(accountId, ONBOARDED);
    await app.database.query(
      ROLES.app,
      `UPDATE app.seller_accounts SET stripe_checked_at = now() + interval '1 hour'
       WHERE user_id = $1`,
      [userId],
    );

    await send(newEvent({ account: accountId }));

    expect(await flagsOf(userId)).toMatchObject({ charges_enabled: false });
  });

  // As a mistake of ours (500), so Sentry tells us: nobody is waiting for the answer.
  it.each([
    ['our own mistake', new Error('no answer')],
    ['Stripe being unavailable', new AppError(503, 'SERVICE_UNAVAILABLE', 'Stripe')],
  ])('is tried again later after %s', async (_what, error) => {
    const { accountId } = await newSeller(app);
    const event = newEvent({ account: accountId });
    const failure = vi.spyOn(app.services.stripe.accounts, 'get').mockImplementationOnce(() => {
      throw error;
    });

    const first = await send(event);
    failure.mockRestore();
    const second = await send(event);

    expect(first.body).toMatchObject({ status: 500, code: 'INTERNAL' });
    expect(second.status).toBe(200);
    expect(await stored(event.id)).toHaveLength(1);
  });
});

describe('any other news', () => {
  it.each([
    ['about an account we do not know', {}],
    ['of a kind we do not use', { type: 'balance.available' }],
  ])('%s is taken, and changes nothing', async (_what, change) => {
    const event = newEvent(change);

    expect((await send(event)).status).toBe(200);
    expect(await stored(event.id)).toHaveLength(1);
  });

  it('leaves nothing about the person in our database or our log', async () => {
    const event = newEvent();
    await send(event);
    await send(event, { secret: 'whsec_other' });

    expect(await stored(event.id)).toMatchObject([{ payload: null }]);
    expect(JSON.stringify(log.lines)).not.toContain('secret-person');
  });
});

describe('a message that is not for us', () => {
  it('is refused when Stripe did not sign it', async () => {
    const event = newEvent();

    const response = await send(event, { secret: 'whsec_other' });

    expect(response.body).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    expect(await stored(event.id)).toHaveLength(0);
  });

  it('is refused when real money arrives at the test address', async () => {
    const event = newEvent({ livemode: true });

    expect((await send(event)).status).toBe(400);
    expect(await stored(event.id)).toHaveLength(0);
  });

  it('is taken at the live address when it is a test, and changes nothing', async () => {
    const live = await startTestApp({ hasLiveKey: true });
    const payload = JSON.stringify(newEvent());
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });

    const response = await live
      .visitor()
      .post('/api/webhooks/stripe/live')
      .set({ 'Content-Type': 'application/json', 'Stripe-Signature': signature })
      .send(payload);
    const events = await live.database.query(ROLES.app, 'SELECT id FROM app.stripe_events');
    await live.stop();

    expect(response.status).toBe(200);
    expect(events).toHaveLength(0);
  });

  it('waits at the live address until that is set up', async () => {
    expect((await send(newEvent(), { mode: 'live' })).status).toBe(503);
  });

  it('is refused without a body', async () => {
    const response = await app.visitor().post('/api/webhooks/stripe/test');

    expect(response.status).toBe(400);
  });
});
