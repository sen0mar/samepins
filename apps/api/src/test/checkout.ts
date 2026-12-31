import { ROLES } from '@samepins/db';
import type { GuideViewer, Language } from '@samepins/shared';
import { PAID_CHECKOUT } from '@samepins/test-utils';
import { SAMPLE_CODE } from './sample-guide';
import { newMember, type TestApp, type Visitor } from './sign-in-app';
import { newEvent, sendStripeEvent } from './stripe-events';

export const viewerOf = async (
  visitor: Visitor,
  { country = 'FR', locale = 'en' }: { country?: string | null; locale?: Language } = {},
) => {
  const request = visitor.get(`/api/v1/guides/${SAMPLE_CODE}/viewer?locale=${locale}`);
  if (country) void request.set('CloudFront-Viewer-Country', country);

  return (await request).body as GuideViewer;
};

/** Someone signed in, with these things about them. */
export async function memberWith(app: TestApp, change: string) {
  const { visitor, email } = await newMember(app);
  await app.database.query(
    ROLES.owner,
    `UPDATE app.profiles SET ${change}
     WHERE user_id = (SELECT id FROM auth."user" WHERE email = $1)`,
    [email],
  );
  const { id } = (await visitor.get('/api/v1/me')).body as { id?: string };

  return { visitor, email, id: id ?? '' };
}

/** Someone who lives in France. */
export const newBuyer = (app: TestApp) => memberWith(app, "residence_country = 'FR'");

/** Ticks the box and goes to pay for the sample guide, from France. */
export const buy = async (visitor: Visitor, change: Record<string, unknown> = {}, from = 'FR') =>
  visitor
    .post('/api/v1/checkout')
    .set('CloudFront-Viewer-Country', from)
    .send({
      guideCode: SAMPLE_CODE,
      waiverTextId: (await viewerOf(visitor)).waiverTextId,
      waiverAccepted: true,
      locale: 'en',
      ...change,
    });

export interface PurchaseRecord extends Record<string, unknown> {
  id: string;
  status: string;
  stripe_checkout_session_id: string;
}

/** Oldest first. */
export const purchasesOf = ({ database }: TestApp, buyerId: string) =>
  database.query<PurchaseRecord>(
    ROLES.app,
    'SELECT * FROM app.purchases WHERE buyer_id = $1 ORDER BY id',
    [buyerId],
  );

/** What Stripe does once a card has paid on a page. */
export function payAt({ services }: TestApp, sessionId: string): void {
  const { checkouts } = services.stripe;
  const page = checkouts.get(sessionId);
  if (!page) throw new Error(`No page ${sessionId}`);

  checkouts.set(sessionId, { ...page, ...PAID_CHECKOUT, paymentIntentId: `pi_${sessionId}` });
}

export const checkoutEvent = (sessionId: string, type = 'checkout.session.completed') =>
  newEvent({
    type,
    account: 'acct_sample',
    data: { object: { id: sessionId, object: 'checkout.session' } },
  });

/** Someone who has paid for the sample guide, and Stripe has told us. */
export async function newOwner(app: TestApp) {
  const buyer = await newBuyer(app);
  await buy(buyer.visitor);
  const [purchase] = await purchasesOf(app, buyer.id);
  const sessionId = purchase?.stripe_checkout_session_id ?? '';
  payAt(app, sessionId);
  const response = await sendStripeEvent(app, checkoutEvent(sessionId));
  if (response.status !== 200) throw new Error(`not paid: ${response.text}`);

  return { ...buyer, sessionId, purchaseId: purchase?.id ?? '' };
}
