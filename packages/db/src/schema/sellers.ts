import { ONBOARDING_STATUSES, SELLER_TYPES, type SellerCountry } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import { boolean, char, check, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, isOneOf, moment, updatedAt } from './columns';
import { legalTexts } from './legal-texts';
import { profiles } from './profiles';

/**
 * Who sells, and how far they are with Stripe (docs/database/tables-people-photos.md). A person has
 * one row for Stripe's test mode and one for real money: a test seller never counts as a real one.
 */
export const sellerAccounts = appSchema.table(
  'seller_accounts',
  {
    userId: uuid()
      .notNull()
      .references(() => profiles.userId, { onDelete: 'cascade' }),
    /** Real money, or Stripe's test mode. */
    livemode: boolean().notNull(),

    sellerType: text({ enum: SELLER_TYPES }).notNull(),
    businessName: text(),
    /** Where they live, and so the country of their Stripe account, fixed once that exists. */
    country: char({ length: 2 }).$type<SellerCountry>().notNull(),
    agreementTextId: uuid()
      .notNull()
      .references(() => legalTexts.id),
    agreementAcceptedAt: moment().notNull(),

    stripeAccountId: text().unique('seller_accounts_stripe_account_id_unique'),
    onboardingStatus: text({ enum: ONBOARDING_STATUSES }).notNull().default('not_started'),
    chargesEnabled: boolean().notNull().default(false),
    payoutsEnabled: boolean().notNull().default(false),
    /** When we asked Stripe for the three above: an older answer never replaces a newer one. */
    stripeCheckedAt: moment(),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    primaryKey({ name: 'seller_accounts_pkey', columns: [table.userId, table.livemode] }),

    check('seller_accounts_seller_type_check', isOneOf(table.sellerType, SELLER_TYPES)),
    check(
      'seller_accounts_business_name_check',
      sql`${table.sellerType} = 'business' OR ${table.businessName} IS NULL`,
    ),
    check('seller_accounts_country_check', sql`${table.country} ~ '^[A-Z]{2}$'`),
    check(
      'seller_accounts_onboarding_status_check',
      isOneOf(table.onboardingStatus, ONBOARDING_STATUSES),
    ),
  ],
);
