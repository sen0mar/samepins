import type { Page } from '@playwright/test';
import { z } from 'zod';
import { stack } from './stack';

const REAL_STRIPE = 'https://checkout.stripe.com';

const errorSchema = z.object({ error: z.looseObject({ message: z.string() }) });

interface Payment {
  priceCents: number;
  /** The click that leaves our site for the payment page. */
  leave: () => Promise<void>;
}

/** Pays wherever our app sends the buyer: on the fake Stripe's page, or for real in test mode. */
export async function payAtStripe(page: Page, { priceCents, leave }: Payment): Promise<void> {
  const ourSite = new URL(page.url()).origin;

  // Stripe doesn't want robots on its page (docs.stripe.com/automated-testing), so ours never opens it.
  await page.route(`${REAL_STRIPE}/**`, (route) => route.fulfill({ body: 'Paid without a page' }));

  const [request] = await Promise.all([
    page.waitForRequest(
      (sent) => sent.isNavigationRequest() && new URL(sent.url()).origin !== ourSite,
    ),
    leave(),
  ]);

  if (new URL(request.url()).origin === REAL_STRIPE) {
    await page.goto(await payWithStripesTool(request.url(), priceCents));
  } else {
    await page.getByRole('button', { name: 'Pay with the fake card' }).click();
  }
}

/**
 * Pays with Stripe's test card the way Stripe's own tool does it (`stripe trigger
 * checkout.session.completed`), and says where Stripe sends the buyer afterwards.
 */
async function payWithStripesTool(pageUrl: string, priceCents: number): Promise<string> {
  const sessionId = /cs_test_\w+/.exec(pageUrl)?.[0];
  if (!sessionId) throw new Error('Stripe opened a page that is not for a test payment');

  const path = `/v1/checkout/sessions/${sessionId}`;
  const { customer_email: email } = await askStripe(z.object({ customer_email: z.email() }), path);

  const card = await askStripe(z.object({ id: z.string() }), '/v1/payment_methods', {
    type: 'card',
    'card[token]': 'tok_visa',
    'billing_details[name]': 'Robot',
    // Stripe refuses a card with another email than the buyer's.
    'billing_details[email]': email,
    'billing_details[address][country]': 'FR',
  });
  await askStripe(z.object({}), `/v1/payment_pages/${sessionId}/confirm`, {
    payment_method: card.id,
    expected_amount: String(priceCents),
  });

  const session = z.object({ payment_status: z.literal('paid'), success_url: z.url() });

  return (await askStripe(session, path)).success_url;
}

/**
 * In the container of Stripe's tool, which has the key, on the account of the guide's seller. With
 * `fields` it changes something; without, it only looks.
 */
async function askStripe<Schema extends z.ZodType>(
  schema: Schema,
  path: string,
  fields?: Record<string, string>,
): Promise<z.infer<Schema>> {
  const method = fields ? 'post' : 'get';
  const data = Object.entries(fields ?? {}).flatMap(([name, value]) => ['-d', `${name}=${value}`]);
  const inSellersName = 'exec stripe "$@" --stripe-account "$SELLER_ACCOUNT"';
  const answer: unknown = JSON.parse(
    await stack(
      ...['exec', '-T', 'stripe', 'sh', '-c', inSellersName, 'sh', method, path, ...data],
    ),
  );

  // The tool ends well whatever Stripe says, for example that the key may not do this.
  const refusal = errorSchema.safeParse(answer);
  if (refusal.success) {
    throw new Error(`Stripe refused ${path}: ${JSON.stringify(refusal.data.error)}`);
  }

  return schema.parse(answer);
}
