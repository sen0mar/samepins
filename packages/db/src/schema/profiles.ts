import { DEFAULT_LANGUAGE, LANGUAGES, USER_ROLES } from '@samepins/shared';
import { sql } from 'drizzle-orm';
import { boolean, char, check, date, index, jsonb, text, unique, uuid } from 'drizzle-orm/pg-core';
import { appSchema } from './app-schema';
import { user } from './auth';
import { createdAt, isOneOf, moment, updatedAt } from './columns';
import { legalTexts } from './legal-texts';

/** What we know about a person, one row per user (docs/database/tables-people-photos.md). */
export const profiles = appSchema.table(
  'profiles',
  {
    userId: uuid()
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),

    handle: text().notNull().unique(),
    handleChangedAt: moment(),
    displayName: text().notNull(),
    bio: text(),
    socialLinks: jsonb().$type<Record<string, string>>().notNull().default({}),
    locale: text({ enum: LANGUAGES }).notNull().default(DEFAULT_LANGUAGE),

    residenceCountry: char({ length: 2 }),
    birthDate: date(),
    minAgeConfirmedAt: moment().notNull(),
    termsTextId: uuid().references(() => legalTexts.id),
    termsAcceptedAt: moment(),

    role: text({ enum: USER_ROLES }).notNull().default('user'),
    suspendedAt: moment(),
    suspendedUntil: moment(),
    /** Sessions older than this no longer count: set when the password changes. */
    sessionsValidAfter: moment(),

    isDemo: boolean().notNull().default(false),
    demoExpiresAt: moment(),

    deletedAt: moment(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // What the tables of real and demo purchases will point to, so the two never mix.
    unique('profiles_user_id_is_demo_unique').on(table.userId, table.isDemo),
    index()
      .on(table.demoExpiresAt)
      .where(sql`${table.isDemo}`),

    check('profiles_handle_check', sql`${table.handle} ~ '^[a-z0-9_]{3,30}$'`),
    check('profiles_display_name_check', sql`char_length(${table.displayName}) BETWEEN 1 AND 60`),
    check('profiles_bio_check', sql`char_length(${table.bio}) <= 500`),
    check('profiles_social_links_check', sql`jsonb_typeof(${table.socialLinks}) = 'object'`),
    check('profiles_locale_check', isOneOf(table.locale, LANGUAGES)),
    check('profiles_residence_country_check', sql`${table.residenceCountry} ~ '^[A-Z]{2}$'`),
    check('profiles_role_check', isOneOf(table.role, USER_ROLES)),
    check('profiles_demo_expires_at_check', sql`${table.isDemo} OR ${table.demoExpiresAt} IS NULL`),
  ],
);
