import { boolean, jsonb, text } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { moment } from './columns';

/**
 * Every message from Stripe we have dealt with, so none counts twice
 * (docs/database/tables-buying.md "stripe_events").
 */
export const stripeEvents = appSchema.table('stripe_events', {
  /** Stripe's own, `evt_…`. */
  id: text().primaryKey(),
  /** The seller's Stripe account it is about. */
  accountId: text(),
  type: text().notNull(),
  livemode: boolean().notNull(),
  stripeCreatedAt: moment().notNull(),
  receivedAt: moment().notNull().defaultNow(),
  processedAt: moment().notNull().defaultNow(),
  /** Never for an event about an account: it would describe a person. */
  payload: jsonb(),
});
