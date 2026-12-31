import type { TestDatabase } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { ROLES } from '../src/roles';
import { addProfile, insertOf } from './people';

type Database = Pick<TestDatabase, 'query'>;
type Row = Record<string, unknown>;

/** Adds a row as the owner of the tables: the app only reads them for now. */
async function add(database: Database, table: string, row: Row): Promise<string> {
  const [sql, params] = insertOf(table, row);
  const [added] = await database.query<{ id: string }>(ROLES.owner, `${sql} RETURNING id`, params);

  return added?.id ?? '';
}

export interface GuideIds {
  sellerId: string;
  guideId: string;
  versionId: string;
  dayId: string;
}

export const addPhoto = (database: Database, ownerId: string, change: Row = {}) =>
  add(database, 'app.photos', { owner_id: ownerId, purpose: 'guide', status: 'ready', ...change });

export const addGuide = (database: Database, sellerId: string, change: Row = {}) =>
  add(database, 'app.guides', {
    code: randomUUID()
      .replace(/[^1-9a-f]/g, '')
      .slice(0, 10)
      .padEnd(10, 'x'),
    seller_id: sellerId,
    is_demo: false,
    language: 'en',
    ...change,
  });

export const addVersion = (
  database: Database,
  { guideId, sellerId }: Pick<GuideIds, 'guideId' | 'sellerId'>,
  change: Row = {},
) =>
  add(database, 'app.guide_versions', {
    guide_id: guideId,
    seller_id: sellerId,
    number: 1,
    ...change,
  });

export const addDay = (database: Database, versionId: string, change: Row = {}) =>
  add(database, 'app.guide_days', { version_id: versionId, day_number: 1, ...change });

export const addStop = (
  database: Database,
  { versionId, sellerId, dayId }: Pick<GuideIds, 'versionId' | 'sellerId' | 'dayId'>,
  change: Row = {},
) =>
  add(database, 'app.guide_stops', {
    version_id: versionId,
    seller_id: sellerId,
    day_id: dayId,
    position: 1,
    name: 'A viewpoint',
    category: 'see',
    location: 'SRID=4326;POINT(-9.13 38.71)',
    city: 'Lisbon',
    country: 'PT',
    ...change,
  });

/** A seller's guide with an empty first day, still a draft. */
export async function addDraft(database: Database, seller: Row = {}): Promise<GuideIds> {
  const sellerId = await addProfile(database, seller);
  const guideId = await addGuide(database, sellerId, { is_demo: seller['is_demo'] ?? false });
  const versionId = await addVersion(database, { guideId, sellerId });
  const dayId = await addDay(database, versionId);

  return { sellerId, guideId, versionId, dayId };
}

/** What a version needs before it can be published. */
export async function fillVersion(
  database: Database,
  { versionId, sellerId }: GuideIds,
  change: Row = {},
): Promise<void> {
  const row = {
    title: 'Three days in Lisbon',
    summary: 'Hills, trams and custard tarts.',
    cover_photo_id: await addPhoto(database, sellerId),
    countries: ['PT'],
    travel_month: 5,
    travel_year: 2026,
    length_days: 1,
    budget_amount_minor: 30000,
    budget_currency: 'EUR',
    budget_eur_cents: 30000,
    ...change,
  };
  const columns = Object.keys(row).map((column, index) => `${column} = $${String(index + 2)}`);

  await database.query(
    ROLES.owner,
    `UPDATE app.guide_versions SET ${columns.join(', ')} WHERE id = $1`,
    [versionId, ...Object.values(row)],
  );
}

export const setState = (database: Database, versionId: string, state: string) =>
  database.query(ROLES.owner, 'UPDATE app.guide_versions SET state = $2 WHERE id = $1', [
    versionId,
    state,
  ]);
