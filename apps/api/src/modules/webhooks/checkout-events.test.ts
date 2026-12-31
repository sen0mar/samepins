import { ROLES } from '@samepins/db';
import type { Problem } from '@samepins/shared';
import { PAID_CHECKOUT } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  buy,
  checkoutEvent,
  newBuyer,
  newOwner,
  payAt,
  purchasesOf,
  viewerOf,
  type PurchaseRecord,
} from '../../test/checkout';
import { addSampleGuide } from '../../test/sample-guide';
import { startTestApp, type TestApp } from '../../test/sign-in-app';
import { sendStripeEvent } from '../../test/stripe-events';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
  await addSampleGuide(app);
});

afterAll(async () => {
  await app.stop();
});

/** Someone on Stripe's page, who hasn't paid yet. */
async function newPayer() {
  const buyer = await newBuyer(app);
  await buy(buyer.visitor);
  const [purchase] = await purchasesOf(app, buyer.id);

  return {
    ...buyer,
    purchaseId: purchase?.id ?? '',
    sessionId: purchase?.stripe_checkout_session_id ?? '',
  };
}

const send = (event: object, secret?: string) =>
  sendStripeEvent(app, event, secret ? { secret } : {});

const receiptsOf = (userId: string) =>
  app.database.query<{ id: string }>(ROLES.app, 'SELECT * FROM app.email_log WHERE user_id = $1', [
    userId,
  ]);

const jobsFor = async (userId: string) => {
  const ids = (await receiptsOf(userId)).map(({ id }) => id);

  return app.services.jobs.filter(({ data }) =>
    ids.includes((data as { emailId: string }).emailId),
  );
};

const statesOf = async (buyerId: string) =>
  (await purchasesOf(app, buyerId)).map(({ status }) => status);

describe('a payment', () => {
  it('makes the guide theirs, and sends one receipt', async () => {
    const { visitor, id, purchaseId, sessionId } = await newPayer();
    payAt(app, sessionId);

    const response = await send(checkoutEvent(sessionId));

    expect(response.status).toBe(200);
    expect(await purchasesOf(app, id)).toMatchObject([
      {
        status: 'paid',
        paid_at: expect.any(Date) as Date,
        card_country: 'FR',
        stripe_payment_intent_id: `pi_${sessionId}`,
        stripe_charge_id: 'ch_1',
      },
    ]);
    expect((await visitor.get(`/api/v1/purchases/${purchaseId}`)).body).toEqual({
      id: purchaseId,
      status: 'paid',
    });
    expect(await viewerOf(visitor)).toMatchObject({ owned: true });
    expect(await receiptsOf(id)).toMatchObject([
      { template: 'purchase-receipt', status: 'queued', dedupe_key: `receipt:${purchaseId}` },
    ]);
    expect(await jobsFor(id)).toHaveLength(1);
  });

  it('counts once, whether Stripe repeats a message or sends another about it', async () => {
    const { id, sessionId } = await newPayer();
    payAt(app, sessionId);
    const event = checkoutEvent(sessionId);
    const other = checkoutEvent(sessionId, 'checkout.session.async_payment_succeeded');

    const answers = await Promise.all([send(event), send(event), send(other)]);
    answers.push(await send(event));

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
    expect(await statesOf(id)).toEqual(['paid']);
    expect(await receiptsOf(id)).toHaveLength(1);
    expect(await jobsFor(id)).toHaveLength(1);
  });

  it('stays paid when older news arrives later', async () => {
    const { id, sessionId } = await newOwner(app);

    await send(checkoutEvent(sessionId, 'checkout.session.expired'));

    expect(await statesOf(id)).toEqual(['paid']);
  });

  it('is neither kept nor receipted when the receipt cannot be queued, then tried again', async () => {
    const { id, sessionId } = await newPayer();
    payAt(app, sessionId);
    const event = checkoutEvent(sessionId);
    const failure = vi.spyOn(app.services.jobs, 'push').mockImplementationOnce(() => {
      throw new Error('no queue');
    });

    const first = await send(event);
    const between = [await statesOf(id), await receiptsOf(id)];
    failure.mockRestore();
    const second = await send(event);

    expect([first.status, second.status]).toEqual([500, 200]);
    expect(between).toEqual([['pending'], []]);
    expect(await statesOf(id)).toEqual(['paid']);
    expect(await jobsFor(id)).toHaveLength(1);
  });
});

/** Has the page say something else than what we asked for. */
function changePage(sessionId: string, change: object): void {
  const { checkouts } = app.services.stripe;
  const page = checkouts.get(sessionId);
  if (page) checkouts.set(sessionId, { ...page, ...change });
}

describe('a purchase stays unpaid', () => {
  it.each([
    ['another price', { totalCents: 5000 }],
    ['other money', { currency: 'huf' }],
  ])('and somebody has to look when the buyer paid %s', async (_what, change) => {
    const { id, sessionId } = await newPayer();
    payAt(app, sessionId);
    changePage(sessionId, change);

    expect((await send(checkoutEvent(sessionId))).status).toBe(500);
    expect(await statesOf(id)).toEqual(['pending']);
    expect(await receiptsOf(id)).toEqual([]);
  });

  it('until Stripe can show the payment: the message comes again', async () => {
    const { id, sessionId } = await newPayer();
    payAt(app, sessionId);
    const { checkouts } = app.services.stripe;
    const page = checkouts.get(sessionId);
    const event = checkoutEvent(sessionId);

    checkouts.delete(sessionId);
    const first = await send(event);
    if (page) checkouts.set(sessionId, page);
    const second = await send(event);

    expect([first.status, second.status]).toEqual([500, 200]);
    expect(await statesOf(id)).toEqual(['paid']);
  });

  it('when somebody else signed the message', async () => {
    const { id, sessionId } = await newPayer();
    payAt(app, sessionId);

    expect((await send(checkoutEvent(sessionId), 'whsec_other')).status).toBe(400);
    expect(await statesOf(id)).toEqual(['pending']);
    expect(await receiptsOf(id)).toEqual([]);
  });

  it('when the message says paid and Stripe, asked again, does not', async () => {
    const { id, sessionId } = await newPayer();

    await send(checkoutEvent(sessionId));

    expect(await statesOf(id)).toEqual(['pending']);
  });

  it('when its page closed; then the guide can be bought again', async () => {
    const { visitor, id, sessionId } = await newPayer();
    await app.services.stripe.closeCheckout({ accountId: 'acct_sample', sessionId });

    await send(checkoutEvent(sessionId, 'checkout.session.expired'));
    await buy(visitor);

    expect(await statesOf(id)).toEqual(['expired', 'pending']);
  });
});

describe('a payment for a purchase we no longer have', () => {
  it('is ignored when a seller copied the notes of another one', async () => {
    const { id, sessionId } = await newPayer();
    const page = app.services.stripe.checkouts.get(sessionId);
    if (!page) throw new Error('No page');
    const copy = { ...page, ...PAID_CHECKOUT, sessionId: 'cs_test_copy', feeCents: null };
    app.services.stripe.checkouts.set('cs_test_copy', copy);

    const response = await send(checkoutEvent('cs_test_copy'));

    expect(response.status).toBe(200);
    expect(await statesOf(id)).toEqual(['pending']);
  });

  /** As after a restored backup: the payment is newer than the dump. */
  async function lose({ id }: { id: string }): Promise<PurchaseRecord> {
    const [purchase] = await purchasesOf(app, id);
    await app.database.query(ROLES.owner, 'DELETE FROM app.purchases WHERE buyer_id = $1', [id]);

    if (!purchase) throw new Error('Nothing to lose');

    return purchase;
  }

  it('makes the purchase again from its notes', async () => {
    const payer = await newPayer();
    payAt(app, payer.sessionId);
    const lost = await lose(payer);

    const response = await send(checkoutEvent(payer.sessionId));

    const [found] = await purchasesOf(app, payer.id);
    const { id, buyer_id, guide_version_id, consent_text_id, consent_at } = lost;
    expect(response.status).toBe(200);
    expect(found).toMatchObject({
      ...{ id, buyer_id, guide_version_id, consent_text_id, consent_at },
      price_cents: 800,
      application_fee_cents: 160,
      stripe_checkout_session_id: payer.sessionId,
      status: 'paid',
      paid_at: expect.any(Date) as Date,
      card_country: 'FR',
      stripe_payment_intent_id: `pi_${payer.sessionId}`,
      stripe_charge_id: 'ch_1',
    });
    expect(await receiptsOf(payer.id)).toHaveLength(1);
  });

  it.each([
    ['someone changed the notes', { notes: { sellerId: randomUUID() } }],
    ['another price was paid', { totalCents: 50 }],
    ['the price is in other money', { currency: 'huf' }],
    ['our part went to nobody, or to someone else', { feeCents: null }],
    ['the money is not of the same kind', { livemode: true }],
    ['it is on the account of another seller', { accountId: 'acct_other' }],
  ])('is ignored when %s: a seller could invent a sale', async (_what, change) => {
    const payer = await newPayer();
    const { checkouts } = app.services.stripe;
    const page = checkouts.get(payer.sessionId);
    if (!page) throw new Error('No page');
    const notes = { ...page.notes, ...('notes' in change ? change.notes : {}) };
    checkouts.set(payer.sessionId, { ...page, ...PAID_CHECKOUT, ...change, notes });
    await lose(payer);

    const response = await send(checkoutEvent(payer.sessionId));

    expect(response.status).toBe(200);
    expect(await purchasesOf(app, payer.id)).toEqual([]);
  });
});

it('shows a purchase to its buyer only', async () => {
  const { purchaseId } = await newOwner(app);
  const { visitor } = await newBuyer(app);

  const answer = await visitor.get(`/api/v1/purchases/${purchaseId}`);

  expect(answer.body as Problem).toMatchObject({ status: 404, code: 'NOT_FOUND' });
});
