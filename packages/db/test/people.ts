import type { TestDatabase } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { ROLES } from '../src/roles';

/** The parts of an INSERT for a row given as `{ column: value }`. */
export function insertOf(table: string, row: Record<string, unknown>): [string, unknown[]] {
  const columns = Object.keys(row);
  const places = columns.map((_, index) => `$${String(index + 1)}`);

  return [
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${places.join(', ')})`,
    Object.values(row),
  ];
}

export async function addUser(
  database: Pick<TestDatabase, 'query'>,
  email = `${randomUUID()}@example.com`,
): Promise<string> {
  const [row] = await database.query<{ id: string }>(
    ROLES.app,
    `INSERT INTO auth."user" (name, email) VALUES ('Ana', $1) RETURNING id`,
    [email],
  );

  return row?.id ?? '';
}

/** A user with a valid profile, plus or minus what the test is about. */
export async function addProfile(
  database: Pick<TestDatabase, 'query'>,
  values: Record<string, unknown> = {},
): Promise<string> {
  const userId = await addUser(database);
  const row = {
    user_id: userId,
    handle: `h_${randomUUID().slice(0, 8)}`,
    display_name: 'Ana',
    min_age_confirmed_at: new Date(),
    ...values,
  };

  await database.query(ROLES.app, ...insertOf('app.profiles', row));

  return userId;
}
