import { createHmac, randomUUID } from 'node:crypto';
import type { FakeCheckout } from '../fake-stripe.ts';

export interface WebhookSettings {
  /** Where the app listens to Stripe. */
  webhookUrl: string;
  webhookSecret: string;
}

/** Tells the app that somebody has paid, signed the way Stripe signs (docs.stripe.com/webhooks). */
export async function sendPaidMessage(
  { sessionId, accountId, livemode }: FakeCheckout,
  { webhookUrl, webhookSecret }: WebhookSettings,
): Promise<void> {
  const time = Math.floor(Date.now() / 1000);
  const body = JSON.stringify({
    id: `evt_${randomUUID()}`,
    object: 'event',
    type: 'checkout.session.completed',
    account: accountId,
    livemode,
    created: time,
    data: { object: { id: sessionId, object: 'checkout.session' } },
  });
  const signature = createHmac('sha256', webhookSecret)
    .update(`${String(time)}.${body}`)
    .digest('hex');

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Stripe-Signature': `t=${String(time)},v1=${signature}`,
    },
    body,
  });

  console.log(`The app answered ${String(response.status)} to the message about ${sessionId}`);
}
