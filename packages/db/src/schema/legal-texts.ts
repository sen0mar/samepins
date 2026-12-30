import { LANGUAGES, LEGAL_TEXT_KINDS } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import { check, integer, text, unique } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { id, isOneOf, moment } from './columns';

/** The exact words people agreed to. Added by migrations, never changed: a new text is a new version. */
export const legalTexts = appSchema.table(
  'legal_texts',
  {
    id: id(),
    kind: text({ enum: LEGAL_TEXT_KINDS }).notNull(),
    version: integer().notNull(),
    locale: text({ enum: LANGUAGES }).notNull(),
    body: text().notNull(),
    publishedAt: moment().notNull().defaultNow(),
  },
  (table) => [
    unique().on(table.kind, table.version, table.locale),
    check('legal_texts_kind_check', isOneOf(table.kind, LEGAL_TEXT_KINDS)),
    check('legal_texts_locale_check', isOneOf(table.locale, LANGUAGES)),
    check('legal_texts_version_check', sql`${table.version} > 0`),
  ],
);
