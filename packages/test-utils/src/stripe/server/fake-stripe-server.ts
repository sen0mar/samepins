import type { IncomingMessage, RequestListener } from 'node:http';
import { text } from 'node:stream/consumers';
import { fakeStripe, PAID_CHECKOUT, type FakeStripe } from '../fake-stripe.ts';
import { sendPaidMessage, type WebhookSettings } from './paid-message.ts';
import { closedPage, paymentPage } from './payment-page.ts';
import { feeIdOf, readNewCheckout, refusal, sessionOf } from './stripe-format.ts';

export interface FakeStripeSettings extends WebhookSettings {
  /** Where a browser finds the payment pages. */
  pagesUrl: string;
}

interface Answer {
  status: number;
  /** An object is sent as JSON, text as a page. */
  body?: object | string;
  location?: string;
  /** Once the answer has left. */
  afterwards?: () => Promise<void>;
}

/** A request, taken apart. */
interface Question {
  method: string;
  path: string;
  /** The seller's account it is about, if any. */
  accountId: string;
  form: URLSearchParams;
}

/**
 * A Stripe to buy from in the browser tests (deploy/e2e/): the few calls our app makes to sell a
 * guide, a page to pay on, and the signed message afterwards. Anything else is refused.
 */
export function createFakeStripeServer(settings: FakeStripeSettings): RequestListener {
  const stripe = fakeStripe();

  return (request, response) => {
    void answerTo(request, stripe, settings)
      .catch((error: unknown) => ({ status: 400, body: refusal('fake', String(error)) }))
      .then(async ({ status, body, location, afterwards }: Answer) => {
        const type = typeof body === 'string' ? 'text/html' : 'application/json';
        response.writeHead(status, { 'Content-Type': type, ...(location && { location }) });
        response.end(typeof body === 'string' ? body : JSON.stringify(body ?? {}));

        await afterwards?.();
      })
      .catch(console.error);
  };
}

async function answerTo(
  request: IncomingMessage,
  stripe: FakeStripe,
  settings: FakeStripeSettings,
): Promise<Answer> {
  const question = {
    method: request.method ?? '',
    path: new URL(request.url ?? '/', settings.pagesUrl).pathname,
    accountId: String(request.headers['stripe-account'] ?? ''),
    form: new URLSearchParams(await text(request)),
  };

  return question.path.startsWith('/pay/')
    ? answerToBuyer(question, stripe, settings)
    : answerToApp(question, stripe, settings);
}

/** The payment page, and a click on its button. */
function answerToBuyer(
  { method, path }: Question,
  { checkouts, asked }: FakeStripe,
  settings: FakeStripeSettings,
): Answer {
  const sessionId = path.slice('/pay/'.length);
  const checkout = checkouts.get(sessionId);
  const order = asked.find(({ purchaseId }) => sessionId === `cs_test_${purchaseId}`);
  if (!checkout || !order) return { status: 404, body: 'No such payment page' };
  if (checkout.status !== 'open') return { status: 410, body: closedPage(checkout) };
  if (method !== 'POST') return { status: 200, body: paymentPage(order) };

  const paid = {
    ...checkout,
    ...PAID_CHECKOUT,
    feeCents: order.applicationFeeCents,
    paymentIntentId: `pi_${sessionId}`,
  };
  checkouts.set(sessionId, paid);

  return {
    status: 303,
    location: order.successUrl,
    afterwards: () => sendPaidMessage(paid, settings),
  };
}

/** Stripe's API, as far as our app uses it to sell. */
async function answerToApp(
  { method, path, accountId, form }: Question,
  stripe: FakeStripe,
  { pagesUrl }: FakeStripeSettings,
): Promise<Answer> {
  const [kind, id = '', action] = path.replace(/^\/v1\/(checkout\/)?/, '').split('/');

  // Asked as ourselves: a fee belongs to the platform, not to the seller.
  if (kind === 'application_fees' && !accountId) {
    const isPaid = [...stripe.checkouts.values()].some(
      ({ sessionId, isPaid }) => isPaid && feeIdOf(sessionId) === id,
    );

    return isPaid ? { status: 200, body: { id, object: 'application_fee' } } : MISSING;
  }

  if (kind !== 'sessions' || !accountId) {
    return { status: 400, body: refusal('fake', `The fake Stripe can't ${method} ${path}`) };
  }

  if (method === 'POST' && !id) {
    const opened = await stripe.openCheckout(readNewCheckout(form, accountId));
    const checkout = { ...opened, url: `${pagesUrl}/pay/${opened.sessionId}` };
    stripe.checkouts.set(checkout.sessionId, checkout);

    return { status: 200, body: sessionOf(checkout) };
  }

  const key = { accountId, sessionId: id };
  const checkout = await stripe.findCheckout(key);
  if (checkout?.accountId !== accountId) return MISSING;
  if (action !== 'expire') return { status: 200, body: sessionOf(checkout) };

  const closed = await stripe.closeCheckout(key);

  return closed ? { status: 200, body: sessionOf(closed) } : MISSING;
}

const MISSING: Answer = { status: 404, body: refusal('resource_missing', 'No such thing') };
