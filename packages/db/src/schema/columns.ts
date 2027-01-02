import { sql, type SQL } from 'drizzle-orm';
import { timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';

/** Columns and checks that many tables share (docs/database/tables-people-photos.md "Tables"). */
export const id = () =>
  uuid()
    .primaryKey()
    .default(sql`uuidv7()`);

export const moment = () => timestamp({ withTimezone: true });

export const createdAt = () => moment().notNull().defaultNow();

export const updatedAt = () => moment().notNull().defaultNow();

/** `char_length(column) <= 600`, for a CHECK. */
export const isAtMost = (column: AnyPgColumn, characters: number): SQL =>
  sql`char_length(${column}) <= ${sql.raw(String(characters))}`;

/** `column IN ('a', 'b')`, for a CHECK. The values are ours, never a visitor's. */
export function isOneOf(column: AnyPgColumn, values: readonly string[]): SQL {
  const list = values.map((value) => `'${value}'`).join(', ');

  return sql`${column} IN (${sql.raw(list)})`;
}
