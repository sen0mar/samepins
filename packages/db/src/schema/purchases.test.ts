import { EU_COUNTRIES } from '@samepins/shared';
import { useTestDatabase } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { addDraft } from '../../test/guides';
import { addProfile, insertOf } from '../../test/people';
import { addPurchase, newPurchase } from '../../test/purchases';
import { ROLES } from '../roles';

const database = useTestDatabase();

const asApp = <Row extends object>(sql: string, params: unknown[] = []) =>
  database.query<Row>(ROLES.app, sql, params);

const setStatus = (id: string, status: string) =>
  asApp('UPDATE app.purchases SET status = $2, paid_at = now() WHERE id = $1', [id, status]);

describe('a purchase', () => {
  it('starts as pending, in euros, with nothing refunded', async () => {
    const id = await addPurchase(database, await newPurchase(database));

    expect(await asApp('SELECT * FROM app.purchases WHERE id = $1', [id])).toMatchObject([
      { status: 'pending', currency: 'EUR', refunded_cents: 0, paid_at: null },
    ]);
  });

  it.each([
    ['with money that does not add up', { net_cents: 799 }, 'purchases_money_check'],
    ['with another fee', { application_fee_cents: 159 }, 'purchases_money_check'],
    ['that is too cheap', { price_cents: 400, net_cents: 400 }, 'purchases_price_cents_check'],
    ['in dollars', { currency: 'USD' }, 'purchases_currency_check'],
    ['with VAT while exempt', { vat_rate_bp: 2000 }, 'purchases_vat_rate_bp_check'],
    ['of an unknown status', { status: 'free', paid_at: new Date() }, 'purchases_status_check'],
    ['paid at no time', { status: 'paid' }, 'purchases_paid_at_check'],
    ['from no real country', { declared_country: 'fr' }, 'purchases_countries_check'],
    ['with more refunded than paid', { refunded_cents: 801 }, 'purchases_refunded_cents_check'],
  ])('is refused %s', async (_what, change, constraint) => {
    await expect(addPurchase(database, await newPurchase(database, change))).rejects.toThrow(
      constraint,
    );
  });

  it('is never of your own guide', async () => {
    const { sellerId, guideId, versionId } = await addDraft(database);
    const purchase = await newPurchase(database, {
      buyer_id: sellerId,
      seller_id: sellerId,
      guide_id: guideId,
      guide_version_id: versionId,
    });

    await expect(addPurchase(database, purchase)).rejects.toThrow('purchases_buyer_check');
  });

  it('names the real seller and a version of that guide', async () => {
    const other = await addDraft(database);

    await expect(
      addPurchase(database, await newPurchase(database, { seller_id: other.sellerId })),
    ).rejects.toThrow('purchases_seller_fk');
    await expect(
      addPurchase(database, await newPurchase(database, { guide_version_id: other.versionId })),
    ).rejects.toThrow('purchases_version_fk');
  });
});

describe('demo accounts', () => {
  const demo = { is_demo: true };

  it('never touch real money', async () => {
    const purchase = await newPurchase(database, { ...demo, livemode: true });

    await expect(addPurchase(database, purchase)).rejects.toThrow('purchases_demo_check');
  });

  it('cannot buy a real guide', async () => {
    const purchase = await newPurchase(database, {
      ...demo,
      buyer_id: await addProfile(database, demo),
    });

    await expect(addPurchase(database, purchase)).rejects.toThrow('purchases_guide_fk');
  });
});

describe('the same guide', () => {
  it.each(['pending', 'paid', 'partially_refunded'])(
    'cannot be bought again while the first purchase is %s',
    async (status) => {
      const purchase = await newPurchase(database);
      await setStatus(await addPurchase(database, purchase), status);

      await expect(
        addPurchase(database, { ...purchase, stripe_checkout_session_id: `cs_${status}` }),
      ).rejects.toThrow('purchases_one_per_guide');
    },
  );

  it('can be bought with real money after a test purchase', async () => {
    const purchase = await newPurchase(database);
    await setStatus(await addPurchase(database, purchase), 'paid');
    const real = { ...purchase, livemode: true, stripe_checkout_session_id: 'cs_live_1' };

    await expect(addPurchase(database, real)).resolves.toBeTruthy();
  });

  it.each(['expired', 'refunded', 'charged_back'])(
    'can be bought again once the first purchase is %s',
    async (status) => {
      const purchase = await newPurchase(database);
      await setStatus(await addPurchase(database, purchase), status);

      await expect(
        addPurchase(database, { ...purchase, stripe_checkout_session_id: `cs_${status}` }),
      ).resolves.toMatch(/-/);
    },
  );
});

describe('the app', () => {
  it.each([
    'price_cents = 500',
    'application_fee_cents = 0',
    'consent_at = now()',
    'buyer_id = seller_id',
    "stripe_checkout_session_id = 'cs_other'",
  ])('cannot change what was agreed: %s', async (change) => {
    await expect(asApp(`UPDATE app.purchases SET ${change}`)).rejects.toThrow(/permission denied/);
  });

  it.each(['purchases', 'email_log', 'vat_rates'])('cannot delete from %s', async (table) => {
    await expect(asApp(`DELETE FROM app.${table}`)).rejects.toThrow(/permission denied/);
  });
});

it('knows the VAT rate of every EU country', async () => {
  const rates = await asApp<{ country: string; rate_bp: number }>(
    'SELECT country, rate_bp FROM app.vat_rates WHERE valid_from <= now()',
  );

  expect(rates.map(({ country }) => country).sort()).toEqual([...EU_COUNTRIES].sort());
  expect(rates).toContainEqual({ country: 'FR', rate_bp: 2000 });
  expect(rates).toContainEqual({ country: 'FI', rate_bp: 2550 });
});

it('logs an email once, whatever asks for it', async () => {
  const email = {
    user_id: await addProfile(database),
    template: 'purchase-receipt',
    locale: 'en',
    dedupe_key: 'receipt:1',
  };
  await asApp(...insertOf('app.email_log', email));

  await expect(asApp(...insertOf('app.email_log', email))).rejects.toThrow(
    'email_log_dedupe_key_unique',
  );
});
