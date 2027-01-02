import { useTestDatabase } from '@samepins/test-utils';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  addDay,
  addDraft,
  addGuide,
  addPhoto,
  addStop,
  addVersion,
  fillVersion,
  setState,
} from '../../test/guides';
import { addProfile } from '../../test/people';
import { ROLES } from '../roles';

const database = useTestDatabase();

const asOwner = <Row extends object>(sql: string, params: unknown[] = []) =>
  database.query<Row>(ROLES.owner, sql, params);

/** A published version with one stop that shows one photo. */
async function addPublished(seller: Record<string, unknown> = {}) {
  const ids = await addDraft(database, seller);
  const stopId = await addStop(database, ids);
  const photoId = await addPhoto(database, ids.sellerId);

  await asOwner(
    `INSERT INTO app.guide_stop_photos (stop_id, seller_id, photo_id, position)
     VALUES ($1, $2, $3, 1)`,
    [stopId, ids.sellerId, photoId],
  );
  await fillVersion(database, ids);
  await setState(database, ids.versionId, 'published');

  return { ...ids, stopId, photoId };
}

describe('a guide', () => {
  it.each([
    ['price under €5', { price_cents: 400 }, 'guides_price_cents_check'],
    ['price over €50', { price_cents: 5100 }, 'guides_price_cents_check'],
    ['price with cents', { price_cents: 1250 }, 'guides_price_cents_check'],
    ['code', { code: 'not-base58' }, 'guides_code_check'],
    [
      'status',
      { status: 'hidden', price_cents: 500, current_version_id: randomUUID() },
      'guides_status_check',
    ],
    ['language', { language: 'EN' }, 'guides_language_check'],
    ['live guide without a version', { status: 'published' }, 'guides_live_check'],
  ])('refuses a wrong %s', async (_what, change, constraint) => {
    await expect(addGuide(database, await addProfile(database), change)).rejects.toThrow(
      constraint,
    );
  });

  it('is a demo guide exactly when its seller is a demo account', async () => {
    const sellerId = await addProfile(database);

    await expect(addGuide(database, sellerId, { is_demo: true })).rejects.toThrow(
      /guides_seller_fk/,
    );
  });

  it('never shows the version of another guide', async () => {
    const mine = await addDraft(database);
    const other = await addDraft(database);

    await expect(
      asOwner('UPDATE app.guides SET current_version_id = $2 WHERE id = $1', [
        mine.guideId,
        other.versionId,
      ]),
    ).rejects.toThrow(/guides_current_version_fk/);
  });
});

describe('the app', () => {
  const asApp = (sql: string, params: unknown[] = []) => database.query(ROLES.app, sql, params);

  /** The same helpers, but with only the app's rights. */
  const appOnly: Pick<typeof database, 'query'> = {
    query: (_role, sql, params) => database.query(ROLES.app, sql, params),
  };

  it('writes and deletes a draft, with its days, stops and photos', async () => {
    const sellerId = await addProfile(database);
    const photoId = await addPhoto(database, sellerId);
    const guideId = await addGuide(appOnly, sellerId);
    const ids = { sellerId, guideId };
    const versionId = await addVersion(appOnly, ids);
    const dayId = await addDay(appOnly, versionId);
    const stopId = await addStop(appOnly, { ...ids, versionId, dayId });

    await asApp(
      `INSERT INTO app.guide_stop_photos (stop_id, seller_id, photo_id, position)
       VALUES ($1, $2, $3, 1)`,
      [stopId, sellerId, photoId],
    );
    await asApp('UPDATE app.guides SET price_cents = 1500 WHERE id = $1', [guideId]);
    await asApp(`UPDATE app.guide_versions SET title = 'Three days' WHERE id = $1`, [versionId]);
    await asApp(`UPDATE app.guide_days SET title = 'Arrival' WHERE id = $1`, [dayId]);
    await asApp(`UPDATE app.guide_stops SET notes = 'Go early' WHERE id = $1`, [stopId]);
    await asApp('DELETE FROM app.guides WHERE id = $1', [guideId]);

    await expect(
      asApp('SELECT id FROM app.guide_stops WHERE id = $1', [stopId]),
    ).resolves.toHaveLength(0);
  });

  it.each([
    ['guides', 'seller_id'],
    ['guides', 'code'],
    ['guides', 'is_demo'],
    ['guide_versions', 'guide_id'],
    ['guide_versions', 'seller_id'],
    ['guide_versions', 'state'],
    ['guide_days', 'version_id'],
    ['guide_stops', 'version_id'],
    ['guide_stops', 'seller_id'],
    ['guide_stop_photos', 'photo_id'],
  ])('never changes a row of %s in its column %s', async (table, column) => {
    await expect(asApp(`UPDATE app.${table} SET ${column} = ${column}`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it('never changes a published version', async () => {
    const { versionId } = await addPublished();

    await expect(
      asApp(`UPDATE app.guide_versions SET title = 'Another' WHERE id = $1`, [versionId]),
    ).rejects.toThrow(/frozen/);
  });
});

describe('a version', () => {
  it('can be half-filled only while it is a draft', async () => {
    const { versionId } = await addDraft(database);

    await expect(setState(database, versionId, 'published')).rejects.toThrow(
      /guide_versions_complete_check/,
    );
  });

  it.each([
    ['title', { title: 'Lisb' }, 'guide_versions_title_check'],
    ['country list', { countries: [] }, 'guide_versions_countries_check'],
    ['month', { travel_month: 13 }, 'guide_versions_travel_month_check'],
    ['length', { length_days: 91 }, 'guide_versions_length_days_check'],
    ['style', { styles: ['luxury'] }, 'guide_versions_styles_check'],
    [
      'number of styles',
      { styles: ['city', 'food', 'solo', 'beach'] },
      'guide_versions_styles_check',
    ],
    ['currency', { budget_currency: 'XXX' }, 'guide_versions_budget_currency_check'],
    ['summary', { summary: 'x'.repeat(601) }, 'guide_versions_summary_check'],
    ['general tips', { general_tips: 'x'.repeat(3001) }, 'guide_versions_general_tips_check'],
    ['budget tips', { budget_tips: 'x'.repeat(1501) }, 'guide_versions_budget_tips_check'],
  ])('refuses a wrong %s', async (_what, change, constraint) => {
    await expect(fillVersion(database, await addDraft(database), change)).rejects.toThrow(
      constraint,
    );
  });

  it("only takes its seller's own photos", async () => {
    const ids = await addDraft(database);
    const photoId = await addPhoto(database, await addProfile(database));

    await expect(fillVersion(database, ids, { cover_photo_id: photoId })).rejects.toThrow(
      /guide_versions_cover_photo_fk/,
    );
  });

  it('is the only draft of its guide', async () => {
    const ids = await addDraft(database);

    await expect(addVersion(database, ids, { number: 2 })).rejects.toThrow(
      /guide_versions_one_draft/,
    );
  });

  it('is the only published one of its guide', async () => {
    const ids = await addPublished();
    const versionId = await addVersion(database, ids, { number: 2 });
    await fillVersion(database, { ...ids, versionId });

    await expect(setState(database, versionId, 'published')).rejects.toThrow(
      /guide_versions_one_published/,
    );
  });
});

describe('a day', () => {
  it.each([
    ['title', { title: 'x'.repeat(101) }, 'guide_days_title_check'],
    ['notes', { notes: 'x'.repeat(1001) }, 'guide_days_notes_check'],
  ])('refuses %s that are too long', async (_what, change, constraint) => {
    const { versionId } = await addDraft(database);

    await expect(addDay(database, versionId, { day_number: 2, ...change })).rejects.toThrow(
      constraint,
    );
  });
});

describe('a stop', () => {
  it.each([
    [
      '18+ place in the preview',
      { is_adult: true, preview_position: 1 },
      'guide_stops_adult_check',
    ],
    ['sixth preview stop', { preview_position: 6 }, 'guide_stops_preview_position_check'],
    ['price without a currency', { price_amount_minor: 500 }, 'guide_stops_price_check'],
    ['category', { category: 'shop' }, 'guide_stops_category_check'],
    ['missing pin', { location: null }, 'location'],
    ['notes', { notes: 'x'.repeat(2001) }, 'guide_stops_notes_check'],
    ['city', { city: 'x'.repeat(101) }, 'guide_stops_city_check'],
    ['place reference', { place_ref: 'x'.repeat(41) }, 'guide_stops_place_ref_check'],
  ])('refuses a wrong %s', async (_what, change, constraint) => {
    await expect(addStop(database, await addDraft(database), change)).rejects.toThrow(constraint);
  });

  it("never sits on another version's day", async () => {
    const mine = await addDraft(database);
    const { dayId } = await addDraft(database);

    await expect(addStop(database, { ...mine, dayId })).rejects.toThrow(/guide_stops_day_fk/);
  });

  it('can swap its place with another in one go', async () => {
    const ids = await addDraft(database);
    await addStop(database, ids, { position: 1 });
    await addStop(database, ids, { position: 2 });

    await expect(
      asOwner('UPDATE app.guide_stops SET position = 3 - position WHERE day_id = $1', [ids.dayId]),
    ).resolves.toBeDefined();
  });
});

describe('a published version', () => {
  it.each([
    ['its title', `UPDATE app.guide_versions SET title = 'Another title' WHERE id = $1`],
    ['its state back', `UPDATE app.guide_versions SET state = 'draft' WHERE id = $1`],
    ['a day', `UPDATE app.guide_days SET title = 'x' WHERE version_id = $1`],
    ['a new day', `INSERT INTO app.guide_days (version_id, day_number) VALUES ($1, 2)`],
    ['a stop', `UPDATE app.guide_stops SET notes = 'x' WHERE version_id = $1`],
    ['a stop away', `DELETE FROM app.guide_stops WHERE version_id = $1`],
    [
      'a photo away',
      `DELETE FROM app.guide_stop_photos WHERE stop_id IN
         (SELECT id FROM app.guide_stops WHERE version_id = $1)`,
    ],
    ['itself away', `DELETE FROM app.guide_versions WHERE id = $1`],
  ])('never changes %s', async (_what, sql) => {
    const { versionId } = await addPublished();

    await expect(asOwner(sql, [versionId])).rejects.toThrow(/frozen/);
  });

  it("doesn't take a stop from a draft", async () => {
    const published = await addPublished();
    const versionId = await addVersion(database, published, { number: 2 });
    const dayId = await addDay(database, versionId);
    const stopId = await addStop(database, { ...published, versionId, dayId });

    await expect(
      asOwner('UPDATE app.guide_stops SET version_id = $2, day_id = $3 WHERE id = $1', [
        stopId,
        published.versionId,
        published.dayId,
      ]),
    ).rejects.toThrow(/frozen/);
  });

  it('gives way to the next one, and can then be cleaned up whole', async () => {
    const { versionId } = await addPublished();

    await setState(database, versionId, 'superseded');
    await asOwner('DELETE FROM app.guide_versions WHERE id = $1', [versionId]);

    const left = await asOwner('SELECT id FROM app.guide_stops WHERE version_id = $1', [versionId]);
    expect(left).toHaveLength(0);
  });

  it('keeps its photos', async () => {
    const { photoId } = await addPublished();

    await expect(asOwner('DELETE FROM app.photos WHERE id = $1', [photoId])).rejects.toThrow(
      /guide_stop_photos_photo_fk/,
    );
  });

  it('goes with its seller, like a demo account that expires', async () => {
    const { sellerId, versionId } = await addPublished({ is_demo: true });

    await asOwner('DELETE FROM auth."user" WHERE id = $1', [sellerId]);

    const left = await asOwner('SELECT id FROM app.guide_versions WHERE id = $1', [versionId]);
    expect(left).toHaveLength(0);
  });
});
