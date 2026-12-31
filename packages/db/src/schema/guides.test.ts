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

  it('can only be read by the app for now', async () => {
    await expect(database.query(ROLES.app, 'SELECT * FROM app.guides')).resolves.toBeDefined();

    for (const table of ['guides', 'guide_versions', 'guide_days', 'guide_stops', 'photos']) {
      await expect(database.query(ROLES.app, `DELETE FROM app.${table}`)).rejects.toThrow(
        /permission denied/,
      );
    }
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
