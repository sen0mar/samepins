import { ROLES } from '@samepins/db';
import { SAMPLE_GUIDE } from '@samepins/db/sample-guide';
import { slugOf, type GuideViewer } from '@samepins/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buy,
  memberWith,
  newBuyer,
  newOwner,
  payAt,
  purchasesOf,
  viewerOf,
} from '../../test/checkout';
import { addSampleGuide, changeSampleGuide, SAMPLE_CODE } from '../../test/sample-guide';
import { signIn, startTestApp, type TestApp, type Visitor } from '../../test/sign-in-app';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
  await addSampleGuide(app);
});

afterAll(async () => {
  await app.stop();
});

const askedOf = (purchaseId: string | undefined) =>
  app.services.stripe.asked.find((asked) => asked.purchaseId === purchaseId);

const urlOf = (response: { body: unknown }) =>
  (response.body as { checkoutUrl: string }).checkoutUrl;

describe('going to pay', () => {
  it("leads to Stripe's page, with the price and our part of it", async () => {
    const { visitor, id, email } = await newBuyer(app);

    const response = await buy(visitor, { locale: 'es' });

    const [purchase] = await purchasesOf(app, id);
    const path = `g/${SAMPLE_CODE}/${slugOf(SAMPLE_GUIDE.title)}`;
    expect(response.status).toBe(200);
    expect(urlOf(response)).toContain(purchase?.stripe_checkout_session_id);
    expect(askedOf(purchase?.id)).toMatchObject({
      accountId: 'acct_sample',
      priceCents: 800,
      applicationFeeCents: 160,
      buyerEmail: email,
      cancelUrl: `http://samepins.test/es/${path}`,
      successUrl: `http://samepins.test/es/library/${path}?purchase=${purchase?.id ?? ''}`,
    });
  });

  it('keeps the money, where the buyer is and what they agreed to; nothing is paid yet', async () => {
    const { visitor, id } = await newBuyer(app);

    await buy(visitor);

    const { waiverTextId } = await viewerOf(visitor);
    expect(await purchasesOf(app, id)).toMatchObject([
      {
        status: 'pending',
        paid_at: null,
        livemode: false,
        price_cents: 800,
        net_cents: 800,
        vat_scheme: 'franchise_en_base',
        vat_rate_bp: 0,
        vat_cents: 0,
        commission_cents: 160,
        application_fee_cents: 160,
        vat_country: 'FR',
        declared_country: 'FR',
        viewer_country: 'FR',
        consent_text_id: waiverTextId,
        consent_at: expect.any(Date) as Date,
        stripe_account_id: 'acct_sample',
      },
    ]);
  });

  it('adds the VAT of the country of the buyer once we have to pay it', async () => {
    const taxed = await startTestApp({ vatScheme: 'standard' });
    await addSampleGuide(taxed);
    const { visitor, id } = await memberWith(taxed, "residence_country = 'FI'");

    await buy(visitor);
    const rows = await purchasesOf(taxed, id);
    await taxed.stop();

    expect(rows).toMatchObject([
      { vat_country: 'FI', vat_rate_bp: 2550, vat_cents: 163, commission_cents: 127 },
    ]);
  });

  it('asks where someone lives once, and keeps it', async () => {
    const { visitor, id } = await memberWith(app, "handle = 'no_country'");

    const without = await buy(visitor);
    const outside = await buy(visitor, { residenceCountry: 'US' });
    const inside = await buy(visitor, { residenceCountry: 'IT' });

    expect(without.body).toMatchObject({ code: 'CANNOT_BUY', detail: 'residence_missing' });
    expect(outside.status).toBe(400);
    expect(inside.status).toBe(200);
    expect(await viewerOf(visitor)).toMatchObject({ canBuy: true });
    expect(await purchasesOf(app, id)).toMatchObject([{ declared_country: 'IT' }]);
  });
});

describe('going to pay again', () => {
  it('leads to the same page while that is open', async () => {
    const { visitor, id } = await newBuyer(app);

    const [first, second] = [await buy(visitor), await buy(visitor)];

    expect(urlOf(second)).toBe(urlOf(first));
    expect(await purchasesOf(app, id)).toHaveLength(1);
  });

  it('leads to one page, even for two clicks at once', async () => {
    const { visitor, id } = await newBuyer(app);

    const answers = await Promise.all([buy(visitor), buy(visitor)]);

    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    expect(new Set(answers.map(urlOf)).size).toBe(1);
    const rows = await purchasesOf(app, id);
    const open = [...app.services.stripe.checkouts.values()].filter(
      ({ status, notes }) => status === 'open' && notes['buyerId'] === id,
    );
    expect(rows).toHaveLength(1);
    expect(open.map(({ sessionId }) => sessionId)).toEqual([rows[0]?.stripe_checkout_session_id]);
  });

  it('closes the first page when the price has changed since', async () => {
    const { visitor, id } = await newBuyer(app);
    await buy(visitor);
    await changeSampleGuide(app, 'price_cents = 900');

    await buy(visitor);
    await changeSampleGuide(app, 'price_cents = 800');

    const rows = await purchasesOf(app, id);
    expect(rows).toMatchObject([
      { status: 'expired', price_cents: 800 },
      { status: 'pending', price_cents: 900 },
    ]);
    expect(
      app.services.stripe.checkouts.get(rows[0]?.stripe_checkout_session_id ?? ''),
    ).toMatchObject({ status: 'expired' });
  });

  it('is refused while a payment is being confirmed', async () => {
    const { visitor, id } = await newBuyer(app);
    await buy(visitor);
    const [purchase] = await purchasesOf(app, id);
    payAt(app, purchase?.stripe_checkout_session_id ?? '');

    const response = await buy(visitor);

    expect(response.body).toMatchObject({ status: 409, code: 'PAYMENT_IN_PROGRESS' });
    // Stripe's page says it is paid, but only Stripe's message makes it so here.
    expect(await purchasesOf(app, id)).toMatchObject([{ status: 'pending', paid_at: null }]);
  });
});

describe('someone who cannot buy is refused', () => {
  const refusal = (detail: GuideViewer['blockReason']) => ({
    status: 403,
    code: 'CANNOT_BUY',
    detail,
  });

  it('outside the EU, by where they are', async () => {
    const { visitor, id } = await newBuyer(app);

    expect((await buy(visitor, {}, 'US')).body).toMatchObject(refusal('not_eu_location'));
    expect(await purchasesOf(app, id)).toEqual([]);
  });

  it('outside the EU, by where they live', async () => {
    const { visitor } = await memberWith(app, "residence_country = 'US'");

    const answer = await buy(visitor, { residenceCountry: 'FR' });

    expect(answer.body).toMatchObject(refusal('not_eu_residence'));
  });

  it('when the guide is their own', async () => {
    const answer = await buy(await sampleSeller());

    expect(answer.body).toMatchObject(refusal('own_guide'));
  });

  it('when they own it already', async () => {
    const { visitor, id } = await newOwner(app);

    expect((await buy(visitor)).body).toMatchObject(refusal('owned'));
    expect(await purchasesOf(app, id)).toHaveLength(1);
  });

  it('under 18, for a guide with places for adults', async () => {
    const { visitor } = await newBuyer(app);
    await changeSampleGuide(app, 'is_adult = true');

    const answer = await buy(visitor);
    await changeSampleGuide(app, 'is_adult = false');

    expect(answer.body).toMatchObject(refusal('age_needed'));
  });

  it('without an account', async () => {
    expect((await buy(app.visitor())).body).toMatchObject({ status: 401 });
  });

  it.each([
    ['without the box ticked', { waiverAccepted: false }, 400, 'VALIDATION_FAILED'],
    ['with a text that is not today’s', { waiverTextId: randomUUID() }, 409, 'WAIVER_CHANGED'],
  ])('%s', async (_how, change, status, code) => {
    const { visitor, id } = await newBuyer(app);

    expect((await buy(visitor, change)).body).toMatchObject({ status, code });
    expect(await purchasesOf(app, id)).toEqual([]);
  });

  it('after 10 tries in a minute', async () => {
    const { visitor } = await newBuyer(app);
    const answers = [];
    for (let tries = 0; tries < 11; tries++) answers.push((await buy(visitor)).status);

    expect(answers.slice(-2)).toEqual([200, 429]);
  });
});

/** Someone signed in as the seller of the sample guide, with the password of a new member. */
async function sampleSeller(): Promise<Visitor> {
  const { id } = await newBuyer(app);
  const [seller] = await app.database.query<{ email: string }>(
    ROLES.owner,
    `WITH moved AS (
       UPDATE auth.account SET (user_id, account_id) =
         (SELECT seller_id, seller_id FROM app.guides WHERE code = $2)
       WHERE user_id = $1 RETURNING user_id
     )
     SELECT email FROM auth."user" JOIN moved ON moved.user_id = id`,
    [id, SAMPLE_CODE],
  );
  const visitor = app.visitor();
  const response = await signIn(visitor, { email: seller?.email ?? '' });
  if (response.status !== 200) throw new Error(`not signed in: ${response.text}`);

  return visitor;
}
