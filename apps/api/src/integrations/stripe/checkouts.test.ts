import { inspect } from 'node:util';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { Stripe } from 'stripe';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createCheckoutGateway, type NewCheckout } from './checkouts';

const SESSIONS = 'https://api.stripe.com/v1/checkout/sessions';
const KEY = { accountId: 'acct_seller', sessionId: 'cs_test_1' };

const server = setupServer();
const gateway = createCheckoutGateway(new Stripe('sk_test_ours', { maxNetworkRetries: 0 }));

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const session = (change: Record<string, unknown> = {}) => ({
  id: 'cs_test_1',
  object: 'checkout.session',
  url: 'https://checkout.stripe.com/c/pay/cs_test_1',
  status: 'open',
  payment_status: 'unpaid',
  amount_total: 800,
  currency: 'eur',
  livemode: false,
  metadata: { purchaseId: 'purchase-1' },
  expires_at: 1_798_675_200,
  payment_intent: null,
  ...change,
});

const PAID = session({
  url: null,
  status: 'complete',
  payment_status: 'paid',
  payment_intent: {
    id: 'pi_1',
    application_fee_amount: 160,
    latest_charge: {
      id: 'ch_1',
      application_fee: 'fee_1',
      payment_method_details: { card: { country: 'FR' } },
    },
  },
});

/** What Stripe answers when we ask, as ourselves, about the fee of a payment. */
const answerFee = (answer: () => Response) =>
  http.get('https://api.stripe.com/v1/application_fees/fee_1', ({ request }) =>
    request.headers.has('stripe-account') ? HttpResponse.error() : answer(),
  );

const OUR_FEE = answerFee(() => HttpResponse.json({ id: 'fee_1', object: 'application_fee' }));

const refusal = (code: string, message = 'No.') =>
  HttpResponse.json({ error: { type: 'invalid_request_error', code, message } }, { status: 404 });

const NEW: NewCheckout = {
  accountId: 'acct_seller',
  purchaseId: 'purchase-1',
  title: 'Lisbon for two',
  priceCents: 800,
  applicationFeeCents: 160,
  buyerEmail: 'ana@example.com',
  language: 'es',
  expiresAt: new Date('2026-12-31T00:00:00Z'),
  successUrl: 'https://samepins.com/es/g/SampLeLsbn?purchase=purchase-1',
  cancelUrl: 'https://samepins.com/es/g/SampLeLsbn',
  notes: { purchaseId: 'purchase-1' },
};

it("opens a page on the seller's account, in euros, with our part of the price", async () => {
  let asked: Record<string, string> = {};
  let headers = new Headers();
  server.use(
    http.post(SESSIONS, async ({ request }) => {
      asked = Object.fromEntries(new URLSearchParams(await request.text()));
      headers = request.headers;

      return HttpResponse.json(session());
    }),
  );

  await expect(gateway.openCheckout(NEW)).resolves.toMatchObject({
    sessionId: 'cs_test_1',
    status: 'open',
    url: 'https://checkout.stripe.com/c/pay/cs_test_1',
  });
  expect(headers.get('stripe-account')).toBe('acct_seller');
  expect(headers.get('idempotency-key')).toBe('checkout:purchase-1');
  expect(asked).toEqual({
    mode: 'payment',
    'allowed_payment_method_types[0]': 'card',
    'adaptive_pricing[enabled]': 'false',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': '800',
    'line_items[0][price_data][product_data][name]': 'Lisbon for two',
    'payment_intent_data[application_fee_amount]': '160',
    'payment_intent_data[metadata][purchaseId]': 'purchase-1',
    'metadata[purchaseId]': 'purchase-1',
    customer_email: 'ana@example.com',
    locale: 'es',
    expires_at: '1798675200',
    success_url: NEW.successUrl,
    cancel_url: NEW.cancelUrl,
  });
});

describe('a payment page', () => {
  it('tells who paid with which card, and what we got', async () => {
    server.use(
      http.get(`${SESSIONS}/cs_test_1`, () => HttpResponse.json(PAID)),
      OUR_FEE,
    );

    await expect(gateway.findCheckout(KEY)).resolves.toEqual({
      ...KEY,
      url: null,
      status: 'complete',
      isPaid: true,
      totalCents: 800,
      currency: 'eur',
      livemode: false,
      feeCents: 160,
      notes: { purchaseId: 'purchase-1' },
      expiresAt: new Date('2026-12-31T00:00:00Z'),
      paymentIntentId: 'pi_1',
      chargeId: 'ch_1',
      cardCountry: 'FR',
    });
  });

  it('paid us nothing when the fee went to someone else', async () => {
    server.use(
      http.get(`${SESSIONS}/cs_test_1`, () => HttpResponse.json(PAID)),
      answerFee(() => refusal('resource_missing')),
    );

    await expect(gateway.findCheckout(KEY)).resolves.toMatchObject({
      isPaid: true,
      feeCents: null,
    });
  });

  it("keeps the buyer's email out of the error when Stripe refuses it", async () => {
    server.use(http.post(SESSIONS, () => refusal('email_invalid', `Invalid: ${NEW.buyerEmail}`)));

    const error = await gateway.openCheckout(NEW).catch((reason: unknown) => reason as Error);

    expect(error).toMatchObject({ status: 503 });
    expect(inspect(error, { depth: 5 })).toContain('email_invalid');
    expect(inspect(error, { depth: 5 })).not.toContain(NEW.buyerEmail);
  });

  it.each(['resource_missing', 'account_invalid'])('is unknown: %s', async (code) => {
    server.use(http.get(`${SESSIONS}/cs_test_1`, () => refusal(code)));

    await expect(gateway.findCheckout(KEY)).resolves.toBeUndefined();
  });

  it('can be closed while it is open', async () => {
    server.use(
      http.get(`${SESSIONS}/cs_test_1`, () => HttpResponse.json(session())),
      http.post(`${SESSIONS}/cs_test_1/expire`, () =>
        HttpResponse.json(session({ status: 'expired', url: null })),
      ),
    );

    await expect(gateway.closeCheckout(KEY)).resolves.toMatchObject({ status: 'expired' });
  });

  it('stays as it is once it is paid', async () => {
    server.use(
      http.get(`${SESSIONS}/cs_test_1`, () => HttpResponse.json(PAID)),
      OUR_FEE,
    );

    await expect(gateway.closeCheckout(KEY)).resolves.toMatchObject({ isPaid: true });
  });
});
