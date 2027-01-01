import { createFakeStripeServer } from '@samepins/test-utils/stripe-server';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import { Stripe } from 'stripe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCheckoutGateway, type CheckoutGateway, type NewCheckout } from './checkouts';
import { createStripeGateway } from './stripe-gateway';

// The fake Stripe of the browser tests (deploy/e2e/), asked by our own Stripe code: it must answer
// like the real one.
const SECRET = 'whsec_fake';

const NEW_CHECKOUT: NewCheckout = {
  accountId: 'acct_seller',
  purchaseId: '01a2ce9f-135c-7328-9f7c-dfce06941b19',
  title: 'Lisbon <3 days>',
  priceCents: 800,
  applicationFeeCents: 160,
  buyerEmail: 'ana@example.com',
  language: 'en',
  expiresAt: new Date('2027-01-01T12:31:00Z'),
  successUrl: 'http://samepins.test/library?purchase=1',
  cancelUrl: 'http://samepins.test/g/1',
  notes: { id: '01a2ce9f-135c-7328-9f7c-dfce06941b19', priceCents: '800', signature: 'x_y-z' },
};

interface Message {
  body: string;
  signature: string;
}

let servers: Server[];
let messages: Message[];
let stripe: CheckoutGateway;

async function start(server: Server): Promise<number> {
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  return (server.address() as AddressInfo).port;
}

beforeEach(async () => {
  servers = [];
  messages = [];

  const app = await start(
    createServer((req, res) => {
      void text(req).then((body) => {
        messages.push({ body, signature: String(req.headers['stripe-signature']) });
        res.end();
      });
    }),
  );

  const fake = createServer();
  const port = await start(fake);
  fake.on(
    'request',
    createFakeStripeServer({
      pagesUrl: `http://127.0.0.1:${String(port)}`,
      webhookUrl: `http://127.0.0.1:${String(app)}/api/webhooks/stripe/test`,
      webhookSecret: SECRET,
    }),
  );
  stripe = createCheckoutGateway(
    new Stripe('sk_test_fake', { host: '127.0.0.1', port, protocol: 'http', maxNetworkRetries: 0 }),
  );
});

afterEach(async () => {
  await Promise.all(
    servers.map((server) => {
      server.closeAllConnections();

      return new Promise((resolve) => server.close(resolve));
    }),
  );
});

const pay = (url: string | null) => fetch(url ?? '', { method: 'POST', redirect: 'manual' });

describe('the fake Stripe of the browser tests', () => {
  it('opens a payment page that says what is sold', async () => {
    const checkout = await stripe.openCheckout(NEW_CHECKOUT);
    const page = await (await fetch(checkout.url ?? '')).text();

    expect(checkout).toMatchObject({
      accountId: 'acct_seller',
      status: 'open',
      isPaid: false,
      totalCents: 800,
      currency: 'eur',
      livemode: false,
      feeCents: null,
      notes: NEW_CHECKOUT.notes,
      expiresAt: NEW_CHECKOUT.expiresAt,
    });
    expect(page).toContain('Lisbon &#60;3 days&#62;');
    expect(page).toContain('€8.00');
  });

  it('sends the buyer back once they pay, and tells the app in a signed message', async () => {
    const { url, sessionId, accountId } = await stripe.openCheckout(NEW_CHECKOUT);
    const answer = await pay(url);

    expect(answer.status).toBe(303);
    expect(answer.headers.get('location')).toBe(NEW_CHECKOUT.successUrl);

    const message = await vi.waitUntil(() => messages[0]);
    const { readEvent } = createStripeGateway({ secretKey: 'sk_test_x', webhookSecret: SECRET });
    expect(readEvent(Buffer.from(message.body), message.signature)).toMatchObject({
      type: 'checkout.session.completed',
      accountId,
      checkoutSessionId: sessionId,
      livemode: false,
    });

    expect(await stripe.findCheckout({ accountId, sessionId })).toMatchObject({
      status: 'complete',
      isPaid: true,
      feeCents: 160,
      cardCountry: 'FR',
      url: null,
    });
  });

  it('takes no payment on a page that was closed or paid before', async () => {
    const closed = await stripe.openCheckout(NEW_CHECKOUT);
    expect(await stripe.closeCheckout(closed)).toMatchObject({ status: 'expired', isPaid: false });
    expect((await pay(closed.url)).status).toBe(410);

    const paid = await stripe.openCheckout({ ...NEW_CHECKOUT, purchaseId: 'another' });
    await pay(paid.url);
    expect((await pay(paid.url)).status).toBe(410);

    await vi.waitUntil(() => messages.length > 0);
    expect(messages).toHaveLength(1);
  });

  it('knows a payment page only on the account of its seller', async () => {
    const { sessionId } = await stripe.openCheckout(NEW_CHECKOUT);

    expect(await stripe.findCheckout({ accountId: 'acct_other', sessionId })).toBeUndefined();
  });

  it('refuses what it has not learned, instead of making something up', async () => {
    await expect(stripe.openCheckout({ ...NEW_CHECKOUT, accountId: '' })).rejects.toThrow();
  });
});
