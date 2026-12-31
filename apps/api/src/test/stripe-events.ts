import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { WEBHOOK_SECRET } from './app-deps';
import type { TestApp } from './sign-in-app';

export const newEvent = (change: Record<string, unknown> = {}) => ({
  id: `evt_${randomUUID()}`,
  object: 'event',
  type: 'account.updated',
  account: 'acct_nobody',
  livemode: false,
  created: Math.floor(Date.now() / 1000),
  data: { object: { email: 'secret-person@example.com' } },
  ...change,
});

export interface SignedHow {
  mode?: 'test' | 'live';
  secret?: string;
}

/** As Stripe sends it: signed, from no page of ours. */
export function sendStripeEvent(
  app: TestApp,
  event: object,
  { mode = 'test', secret = WEBHOOK_SECRET }: SignedHow = {},
) {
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
