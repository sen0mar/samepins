import type { FakeCheckout, FakeNewCheckout } from '../fake-stripe.ts';

/** What the app asks for, out of the form that Stripe's library sends. */
export function readNewCheckout(form: URLSearchParams, accountId: string): FakeNewCheckout {
  const field = (name: string) => {
    const value = form.get(name);
    if (!value) throw new Error(`The fake Stripe needs ${name}`);

    return value;
  };
  const line = 'line_items[0][price_data]';

  return {
    accountId,
    purchaseId: field('metadata[id]'),
    title: field(`${line}[product_data][name]`),
    priceCents: Number(field(`${line}[unit_amount]`)),
    applicationFeeCents: Number(field('payment_intent_data[application_fee_amount]')),
    buyerEmail: field('customer_email'),
    successUrl: field('success_url'),
    cancelUrl: field('cancel_url'),
    expiresAt: new Date(Number(field('expires_at')) * 1000),
    notes: notesIn(form),
  };
}

/** `metadata[name]=value`. */
function notesIn(form: URLSearchParams): Record<string, string> {
  return Object.fromEntries(
    [...form].flatMap(([field, value]) => {
      const name = /^metadata\[(\w+)\]$/.exec(field)?.[1];

      return name ? [[name, value]] : [];
    }),
  );
}

/** The payment page as Stripe's API writes it, with the payment and the card that made it. */
export function sessionOf(checkout: FakeCheckout) {
  const { sessionId, feeCents, paymentIntentId, chargeId, cardCountry } = checkout;

  return {
    id: sessionId,
    object: 'checkout.session',
    url: checkout.url,
    status: checkout.status,
    payment_status: checkout.isPaid ? 'paid' : 'unpaid',
    amount_total: checkout.totalCents,
    currency: checkout.currency,
    livemode: checkout.livemode,
    metadata: checkout.notes,
    expires_at: Math.floor(checkout.expiresAt.getTime() / 1000),
    payment_intent: paymentIntentId && {
      id: paymentIntentId,
      object: 'payment_intent',
      application_fee_amount: feeCents,
      latest_charge: {
        id: chargeId,
        object: 'charge',
        application_fee: feeIdOf(sessionId),
        payment_method_details: { card: { country: cardCountry } },
      },
    },
  };
}

export const feeIdOf = (sessionId: string) => `fee_${sessionId}`;

/** How Stripe says no. */
export const refusal = (code: string, message: string) => ({
  error: { type: 'invalid_request_error', code, message },
});
