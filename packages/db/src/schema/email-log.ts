import { EMAIL_LOG_STATUSES, LANGUAGES, LOGGED_EMAILS } from '@samepins/shared';
import { index, text, uuid, check } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { createdAt, id, isOneOf, moment } from './columns';
import { profiles } from './profiles';
import { purchases } from './purchases';

/**
 * Every email that must leave once and that we may have to prove (docs/database/tables-trust.md
 * "email_log"). Never the address or the text: both are looked up when it is sent.
 */
export const emailLog = appSchema.table(
  'email_log',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => profiles.userId, { onDelete: 'cascade' }),
    template: text({ enum: LOGGED_EMAILS }).notNull(),
    locale: text({ enum: LANGUAGES }).notNull(),
    /** What makes it one email, e.g. `receipt:<purchase id>`. */
    dedupeKey: text().notNull().unique('email_log_dedupe_key_unique'),
    status: text({ enum: EMAIL_LOG_STATUSES }).notNull().default('queued'),
    sesMessageId: text(),
    purchaseId: uuid().references(() => purchases.id, { onDelete: 'cascade' }),
    sentAt: moment(),
    createdAt: createdAt(),
  },
  (table) => [
    index().on(table.userId),
    index().on(table.purchaseId),
    check('email_log_template_check', isOneOf(table.template, LOGGED_EMAILS)),
    check('email_log_locale_check', isOneOf(table.locale, LANGUAGES)),
    check('email_log_status_check', isOneOf(table.status, EMAIL_LOG_STATUSES)),
  ],
);
