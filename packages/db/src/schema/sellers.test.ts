import { useTestDatabase } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { addProfile, insertOf } from '../../test/people';
import { ROLES } from '../roles';

const database = useTestDatabase();

const asApp = <Row extends object>(sql: string, params: unknown[] = []) =>
  database.query<Row>(ROLES.app, sql, params);

/** Starts selling, with some columns changed. */
async function startSelling(userId: string, change: Record<string, unknown> = {}): Promise<void> {
  const [agreement] = await asApp<{ id: string }>(
    `SELECT id FROM app.legal_texts WHERE kind = 'seller_agreement' AND locale = 'en'`,
  );
  const row = {
    user_id: userId,
    livemode: false,
    seller_type: 'private',
    country: 'FR',
    agreement_text_id: agreement?.id,
    agreement_accepted_at: new Date(),
    ...change,
  };

  await asApp(...insertOf('app.seller_accounts', row));
}

const accountsOf = (userId: string) =>
  asApp('SELECT * FROM app.seller_accounts WHERE user_id = $1', [userId]);

describe('seller accounts', () => {
  it('start with nothing done at Stripe', async () => {
    const userId = await addProfile(database);
    await startSelling(userId);

    expect(await accountsOf(userId)).toMatchObject([
      {
        stripe_account_id: null,
        onboarding_status: 'not_started',
        charges_enabled: false,
        payouts_enabled: false,
      },
    ]);
  });

  it('keep test and real money apart: one of each per person', async () => {
    const userId = await addProfile(database);
    await startSelling(userId);
    await startSelling(userId, { livemode: true });

    await expect(startSelling(userId)).rejects.toThrow(/seller_accounts_pkey/);
  });

  it.each([
    ['kind of seller', { seller_type: 'robot' }, 'seller_accounts_seller_type_check'],
    ['country', { country: 'fr' }, 'seller_accounts_country_check'],
    ['status', { onboarding_status: 'maybe' }, 'seller_accounts_onboarding_status_check'],
    [
      'company name for a private person',
      { business_name: 'Ana SL' },
      'seller_accounts_business_name_check',
    ],
  ])('refuse a wrong %s', async (_what, change, constraint) => {
    await expect(startSelling(await addProfile(database), change)).rejects.toThrow(constraint);
  });

  it('never share a Stripe account', async () => {
    const stripeAccount = { stripe_account_id: 'acct_shared' };
    await startSelling(await addProfile(database), stripeAccount);

    await expect(startSelling(await addProfile(database), stripeAccount)).rejects.toThrow(
      /seller_accounts_stripe_account_id_unique/,
    );
  });

  it('go with their person, never alone', async () => {
    const userId = await addProfile(database);
    await startSelling(userId);

    await expect(asApp('DELETE FROM app.seller_accounts')).rejects.toThrow(/permission denied/);

    await asApp('DELETE FROM auth."user" WHERE id = $1', [userId]);
    expect(await accountsOf(userId)).toHaveLength(0);
  });
});

describe('Stripe events', () => {
  const add = (id: string) =>
    asApp(
      `INSERT INTO app.stripe_events (id, type, livemode, stripe_created_at)
       VALUES ($1, 'account.updated', false, now())`,
      [id],
    );

  it('are taken once', async () => {
    await add('evt_once');

    await expect(add('evt_once')).rejects.toThrow(/stripe_events_pkey/);
  });

  it.each([
    ['changed', `UPDATE app.stripe_events SET type = 'other'`],
    ['removed', 'DELETE FROM app.stripe_events'],
  ])('are never %s by the app', async (_what, sql) => {
    await expect(asApp(sql)).rejects.toThrow(/permission denied/);
  });
});
