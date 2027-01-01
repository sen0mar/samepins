import { OPERATOR } from '@samepins/shared';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import Stripe from 'stripe';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createStripeGateway } from './stripe-gateway';

const WEBHOOK_SECRET = 'whsec_test';

const stripe = setupServer();
const gateway = createStripeGateway({ secretKey: 'sk_test_ours', webhookSecret: WEBHOOK_SECRET });

beforeAll(() => {
  stripe.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  stripe.resetHandlers();
});
afterAll(() => {
  stripe.close();
});

describe('a new seller', () => {
  it('gets an account of their own, where buyers see our details instead of theirs', async () => {
    let asked: unknown;
    stripe.use(
      http.post('https://api.stripe.com/v2/core/accounts', async ({ request }) => {
        asked = await request.json();

        return HttpResponse.json({ id: 'acct_1', object: 'v2.core.account' });
      }),
    );

    await expect(gateway.createAccount({ userId: 'user-1', country: 'ES' })).resolves.toBe(
      'acct_1',
    );
    expect(asked).toEqual({
      dashboard: 'full',
      identity: { country: 'ES' },
      defaults: {
        responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' },
        profile: { doing_business_as: 'Samepins', business_url: 'https://samepins.com' },
      },
      configuration: {
        merchant: {
          capabilities: { card_payments: { requested: true } },
          statement_descriptor: { descriptor: 'SAMEPINS' },
          support: { email: OPERATOR.email, url: 'https://samepins.com' },
        },
      },
      metadata: { userId: 'user-1' },
    });
  });

  it("goes on at Stripe's page, and comes back to ours", async () => {
    let asked: unknown;
    stripe.use(
      http.post('https://api.stripe.com/v2/core/account_links', async ({ request }) => {
        asked = await request.json();

        return HttpResponse.json({ url: 'https://connect.stripe.com/setup/1' });
      }),
    );

    await expect(gateway.onboardingUrl('acct_1', 'https://samepins.com/sell')).resolves.toBe(
      'https://connect.stripe.com/setup/1',
    );
    expect(asked).toEqual({
      account: 'acct_1',
      use_case: {
        type: 'account_onboarding',
        account_onboarding: {
          refresh_url: 'https://samepins.com/sell',
          return_url: 'https://samepins.com/sell',
        },
      },
    });
  });

  it('is told to try later when Stripe refuses or cannot be reached', async () => {
    stripe.use(
      http.post('https://api.stripe.com/v2/core/accounts', () =>
        HttpResponse.json({ error: { code: 'nope', message: 'No.' } }, { status: 400 }),
      ),
    );

    await expect(gateway.createAccount({ userId: 'user-1', country: 'ES' })).rejects.toMatchObject({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
    });
  });
});

describe('how far a seller is', () => {
  const NOTHING_DUE = { currently_due: [], past_due: [], disabled_reason: null };
  const DONE = {
    id: 'acct_1',
    details_submitted: true,
    charges_enabled: true,
    payouts_enabled: true,
    requirements: NOTHING_DUE,
  };

  it.each([
    ['complete', 'nothing is left to do', {}],
    ['action_needed', 'the form is not finished', { details_submitted: false }],
    [
      'action_needed',
      'Stripe asks for something more',
      { requirements: { ...NOTHING_DUE, currently_due: ['individual.verification.document'] } },
    ],
    [
      'action_needed',
      'Stripe has refused the account',
      {
        charges_enabled: false,
        requirements: { ...NOTHING_DUE, disabled_reason: 'rejected.other' },
      },
    ],
    ['pending', 'Stripe is still checking', { charges_enabled: false, payouts_enabled: false }],
    ['pending', 'payouts are not on yet', { payouts_enabled: false }],
  ])('is %s when %s', async (onboardingStatus, _when, change) => {
    const account = { ...DONE, ...change };
    stripe.use(
      http.get('https://api.stripe.com/v1/accounts/acct_1', () => HttpResponse.json(account)),
    );

    await expect(gateway.findAccount('acct_1')).resolves.toEqual({
      onboardingStatus,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
    });
  });

  it('is unknown once they have disconnected their account from ours', async () => {
    stripe.use(
      http.get('https://api.stripe.com/v1/accounts/acct_1', () =>
        HttpResponse.json(
          { error: { type: 'invalid_request_error', code: 'account_invalid', message: 'No.' } },
          { status: 403 },
        ),
      ),
    );

    await expect(gateway.findAccount('acct_1')).resolves.toBeUndefined();
  });
});

describe('a message that says it comes from Stripe', () => {
  const event = {
    id: 'evt_1',
    object: 'event',
    type: 'account.updated',
    account: 'acct_1',
    livemode: false,
    created: 1_798_675_200,
    data: { object: { email: 'ana@example.com' } },
  };
  const body = JSON.stringify(event);
  const sign = (secret: string, timestamp = Math.floor(Date.now() / 1000)) =>
    Stripe.webhooks.generateTestHeaderString({ payload: body, secret, timestamp });

  it('is read when Stripe signed it, without what it says about the person', () => {
    expect(gateway.readEvent(Buffer.from(body), sign(WEBHOOK_SECRET))).toEqual({
      id: 'evt_1',
      type: 'account.updated',
      accountId: 'acct_1',
      checkoutSessionId: null,
      livemode: false,
      createdAt: new Date('2026-12-31T00:00:00Z'),
    });
  });

  it.each([
    ['nobody signed it', body, ''],
    ['someone else signed it', body, sign('whsec_other')],
    ['it changed on the way', body.replace('acct_1', 'acct_2'), sign(WEBHOOK_SECRET)],
    ['it is an old one, sent again', body, sign(WEBHOOK_SECRET, 1_700_000_000)],
  ])('is refused when %s, and the error keeps nothing of it', (_why, sent, signature) => {
    let refusal: unknown;
    try {
      gateway.readEvent(Buffer.from(sent), signature);
    } catch (error) {
      refusal = error;
    }

    expect(refusal).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    expect((refusal as Error).cause).toBeUndefined();
  });
});
