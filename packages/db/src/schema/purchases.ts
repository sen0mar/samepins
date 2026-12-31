import { GUIDE_PRICE_CENTS, PURCHASE_STATUSES, VAT_SCHEMES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  foreignKey,
  index,
  integer,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isOneOf, moment, updatedAt } from './columns';
import { guideVersions } from './guide-versions';
import { guides } from './guides';
import { legalTexts } from './legal-texts';
import { profiles } from './profiles';

const { min, max } = GUIDE_PRICE_CENTS;

/**
 * A guide someone buys, from the moment they go to Stripe (docs/database/tables-buying.md). What it
 * cost, who got what and what the buyer agreed to never change: the app has no right to.
 */
export const purchases = appSchema.table(
  'purchases',
  {
    id: id(),
    buyerId: uuid().notNull(),
    isDemo: boolean().notNull(),
    guideId: uuid().notNull(),
    sellerId: uuid().notNull(),
    /** The content they paid for, whatever the seller changes later. */
    guideVersionId: uuid().notNull(),

    status: text({ enum: PURCHASE_STATUSES }).notNull().default('pending'),
    /** Real money, or Stripe's test mode. */
    livemode: boolean().notNull(),

    currency: char({ length: 3 }).notNull().default('EUR'),
    priceCents: integer().notNull(),
    vatCountry: char({ length: 2 }).notNull(),
    vatScheme: text({ enum: VAT_SCHEMES }).notNull(),
    vatRateBp: integer().notNull(),
    vatCents: integer().notNull(),
    netCents: integer().notNull(),
    commissionRateBp: integer().notNull(),
    commissionCents: integer().notNull(),
    applicationFeeCents: integer().notNull(),

    // Where the buyer is, from three sources: the law asks for evidence.
    declaredCountry: char({ length: 2 }).notNull(),
    viewerCountry: char({ length: 2 }),
    cardCountry: char({ length: 2 }),

    consentTextId: uuid()
      .notNull()
      .references(() => legalTexts.id),
    consentAt: moment().notNull(),

    stripeAccountId: text().notNull(),
    stripeCheckoutSessionId: text().notNull().unique('purchases_checkout_session_unique'),
    stripePaymentIntentId: text().unique('purchases_payment_intent_unique'),
    stripeChargeId: text(),
    refundedCents: integer().notNull().default(0),

    paidAt: moment(),
    /** When Stripe's page stops taking the payment. */
    expiresAt: moment(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // With `is_demo` in both, a demo account only buys demo guides.
    foreignKey({
      name: 'purchases_buyer_fk',
      columns: [table.buyerId, table.isDemo],
      foreignColumns: [profiles.userId, profiles.isDemo],
    }).onDelete('restrict'),
    foreignKey({
      name: 'purchases_guide_fk',
      columns: [table.guideId, table.isDemo],
      foreignColumns: [guides.id, guides.isDemo],
    }).onDelete('restrict'),
    foreignKey({
      name: 'purchases_seller_fk',
      columns: [table.guideId, table.sellerId],
      foreignColumns: [guides.id, guides.sellerId],
    }).onDelete('restrict'),
    foreignKey({
      name: 'purchases_version_fk',
      columns: [table.guideVersionId, table.guideId],
      foreignColumns: [guideVersions.id, guideVersions.guideId],
    }).onDelete('restrict'),

    // A guide is bought once: one sale, or one try at a time. Test sales don't stand in the way of
    // real ones.
    uniqueIndex('purchases_one_per_guide')
      .on(table.buyerId, table.guideId, table.livemode)
      .where(sql`${table.status} IN ('pending', 'paid', 'partially_refunded')`),
    // What reviews and saved trips will point to.
    unique('purchases_id_buyer_id_guide_id_unique').on(table.id, table.buyerId, table.guideId),
    index().on(table.buyerId),
    index().on(table.sellerId, table.paidAt),
    index('purchases_guide_id_owned_index')
      .on(table.guideId)
      .where(sql`${table.status} IN ('paid', 'partially_refunded')`),
    index('purchases_expires_at_pending_index')
      .on(table.expiresAt)
      .where(sql`${table.status} = 'pending'`),

    check('purchases_status_check', isOneOf(table.status, PURCHASE_STATUSES)),
    check('purchases_buyer_check', sql`${table.buyerId} <> ${table.sellerId}`),
    check('purchases_demo_check', sql`NOT (${table.isDemo} AND ${table.livemode})`),
    check('purchases_currency_check', sql`${table.currency} = 'EUR'`),
    check(
      'purchases_price_cents_check',
      sql`${table.priceCents} BETWEEN ${sql.raw(`${String(min)} AND ${String(max)}`)}`,
    ),
    check('purchases_vat_scheme_check', isOneOf(table.vatScheme, VAT_SCHEMES)),
    check(
      'purchases_vat_rate_bp_check',
      sql`${table.vatRateBp} BETWEEN 0 AND 3000
        AND (${table.vatScheme} = 'standard' OR ${table.vatRateBp} = 0)`,
    ),
    check(
      'purchases_money_check',
      sql`${table.priceCents} = ${table.netCents} + ${table.vatCents}
        AND ${table.applicationFeeCents} = ${table.commissionCents} + ${table.vatCents}
        AND least(${table.vatCents}, ${table.netCents}, ${table.commissionCents}) >= 0
        AND ${table.applicationFeeCents} <= ${table.priceCents}`,
    ),
    check(
      'purchases_refunded_cents_check',
      sql`${table.refundedCents} BETWEEN 0 AND ${table.priceCents}`,
    ),
    check(
      'purchases_countries_check',
      sql`${table.vatCountry} ~ '^[A-Z]{2}$' AND ${table.declaredCountry} ~ '^[A-Z]{2}$'
        AND ${table.viewerCountry} ~ '^[A-Z]{2}$' AND ${table.cardCountry} ~ '^[A-Z]{2}$'`,
    ),
    check(
      'purchases_paid_at_check',
      sql`${table.status} IN ('pending', 'expired') OR ${table.paidAt} IS NOT NULL`,
    ),
  ],
);
