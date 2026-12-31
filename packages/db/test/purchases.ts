import type { TestDatabase } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { ROLES } from '../src/roles';
import { addDraft } from './guides';
import { addProfile, insertOf } from './people';

type Database = Pick<TestDatabase, 'query'>;
type Row = Record<string, unknown>;

/** A purchase of €8 that breaks no rule, not in the database yet: its buyer and its guide are. */
export async function newPurchase(database: Database, change: Row = {}): Promise<Row> {
  const { sellerId, guideId, versionId } = await addDraft(database);
  const [waiver] = await database.query<{ id: string }>(
    ROLES.app,
    "SELECT id FROM app.legal_texts WHERE kind = 'withdrawal_waiver' AND locale = 'en'",
  );

  return {
    buyer_id: await addProfile(database),
    is_demo: false,
    guide_id: guideId,
    seller_id: sellerId,
    guide_version_id: versionId,
    livemode: false,
    price_cents: 800,
    vat_country: 'FR',
    vat_scheme: 'franchise_en_base',
    vat_rate_bp: 0,
    vat_cents: 0,
    net_cents: 800,
    commission_rate_bp: 2000,
    commission_cents: 160,
    application_fee_cents: 160,
    declared_country: 'FR',
    consent_text_id: waiver?.id,
    consent_at: new Date(),
    stripe_account_id: 'acct_1',
    stripe_checkout_session_id: `cs_test_${randomUUID()}`,
    ...change,
  };
}

/** As the app adds it. Gives its id. */
export async function addPurchase(database: Database, row: Row): Promise<string> {
  const [sql, params] = insertOf('app.purchases', row);
  const [added] = await database.query<{ id: string }>(ROLES.app, `${sql} RETURNING id`, params);

  return added?.id ?? '';
}
