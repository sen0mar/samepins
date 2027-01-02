import { ROLES } from '@samepins/db';
import type { GuideDraft, GuideSummary } from '@samepins/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { memberWith } from '../../../test/checkout';
import { newDesk, publish, refusalOf, VIEWPOINT, type Desk } from '../../../test/editor';
import { newMember, startTestApp, type TestApp } from '../../../test/sign-in-app';

let app: TestApp;
let desk: Desk;

beforeAll(async () => {
  app = await startTestApp();
  desk = await newDesk(app);
});

afterAll(async () => {
  await app.stop();
});

const patch = (change: object, { visitor, at }: Desk = desk) =>
  visitor.patch(at('draft')).send(change);

describe('a guide from nothing to full', () => {
  it('is there again as it was left', async () => {
    const { visitor, at, read, addDay, addStop, addPhoto } = await newDesk(app);
    const [cover, photo] = [await addPhoto(), await addPhoto()];

    await patch(
      {
        title: 'Nine days in Japan',
        summary: 'Temples first, noodles later.',
        generalTips: 'Get a Suica card.',
        budgetTips: 'Lunch menus cost half.',
        countries: ['JP'],
        travelMonth: 4,
        travelYear: 2026,
        styles: ['food', 'city'],
        budget: { amountMinor: 172_110, currency: 'JPY' },
        coverPhotoId: cover,
      },
      { visitor, at } as Desk,
    );
    const first = await addDay({ title: 'Arrival', notes: 'Take it easy.' });
    const second = await addDay();
    const shrine = await addStop(first.id, {
      name: 'Fushimi Inari',
      notes: 'Before 8 in the morning.',
      country: 'JP',
      city: 'Kyoto',
      placeRef: 'W123',
      price: { amountMinor: 0, currency: 'JPY' },
    });
    await addStop(second.id, { name: 'A bar', category: 'do', isAdult: true });
    await visitor.put(at(`draft/stops/${shrine.id}/photos`)).send({ photoIds: [photo] });
    await visitor.put(at('draft/preview-stops')).send({ stopIds: [shrine.id] });
    await visitor.put(at('price')).send({ priceCents: 1500 });

    expect(await read()).toMatchObject({
      status: 'draft',
      isEditable: true,
      language: 'en',
      priceCents: 1500,
      title: 'Nine days in Japan',
      generalTips: 'Get a Suica card.',
      budgetTips: 'Lunch menus cost half.',
      countries: ['JP'],
      travelMonth: 4,
      travelYear: 2026,
      styles: ['food', 'city'],
      // 172.11 yen to the euro: the rate the migration brings.
      budget: { amountMinor: 172_110, currency: 'JPY', eurCents: 100_000 },
      cover: { id: cover, width: 1600, height: 1200 },
      days: [
        {
          id: first.id,
          title: 'Arrival',
          notes: 'Take it easy.',
          stops: [
            {
              name: 'Fushimi Inari',
              location: VIEWPOINT.location,
              placeRef: 'W123',
              price: { amountMinor: 0, currency: 'JPY', eurCents: 0 },
              previewPosition: 1,
              photos: [{ id: photo }],
            },
          ],
        },
        { id: second.id, title: null, stops: [{ name: 'A bar', isAdult: true, photos: [] }] },
      ],
    });
  });

  it('starts empty, with the title if there is one, in the language of its seller', async () => {
    const { visitor } = await memberWith(app, "locale = 'it'");

    const answer = await visitor.post('/api/v1/guides').send({ title: '  Nove giorni  ' });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      title: 'Nove giorni',
      language: 'it',
      code: expect.stringMatching(/^[1-9A-HJ-NP-Za-km-z]{10}$/) as string,
      countries: [],
      budget: null,
      cover: null,
      days: [],
    });
  });

  it('is a demo guide when its seller is a demo account', async () => {
    const { visitor } = await memberWith(app, 'is_demo = true');

    expect((await visitor.post('/api/v1/guides').send({})).status).toBe(200);
  });
});

describe('changing the facts of a trip', () => {
  it('leaves out what the change leaves out', async () => {
    await patch({ title: 'Three days in Lisbon', styles: ['city'] });

    const answer = await patch({ summary: 'Hills and trams.' });

    expect(answer.body).toMatchObject({
      title: 'Three days in Lisbon',
      summary: 'Hills and trams.',
      styles: ['city'],
    });
    expect(answer.body).not.toHaveProperty('days');
  });

  it('empties a fact', async () => {
    await patch({
      title: 'Three days in Lisbon',
      summary: 'Hills.',
      countries: ['PT'],
      budget: { amountMinor: 100, currency: 'EUR' },
    });

    const answer = await patch({ title: null, summary: ' ', countries: [], budget: null });

    expect(answer.body).toMatchObject({ title: null, summary: null, countries: [], budget: null });
  });

  it('takes an empty change', async () => {
    expect((await patch({})).status).toBe(200);
  });

  it.each([
    ['a summary over 600 characters', { summary: 'x'.repeat(601) }],
    ['a title under 5', { title: 'Lisb' }],
    ['four styles', { styles: ['city', 'food', 'solo', 'beach'] }],
    ['a budget over €100,000', { budget: { amountMinor: 10_000_001, currency: 'EUR' } }],
    ['as much in dollars', { budget: { amountMinor: 20_000_000, currency: 'USD' } }],
  ])('refuses %s', async (_what, change) => {
    expect(refusalOf(await patch(change))).toEqual([400, 'VALIDATION_FAILED']);
  });

  it("takes only the seller's own photo as its cover, once it is ready", async () => {
    const other = await newDesk(app);
    const theirs = await other.addPhoto();

    expect(refusalOf(await patch({ coverPhotoId: theirs }))).toEqual([409, 'PHOTO_NOT_USABLE']);
    expect((await desk.read()).cover).toBeNull();
  });
});

describe('the price', () => {
  it.each([400, 5100, 1250])('is never %d cents', async (priceCents) => {
    const answer = await desk.visitor.put(desk.at('price')).send({ priceCents });

    expect(answer.status).toBe(400);
  });
});

describe('the list of own guides', () => {
  it('has the last changed first, and nobody else’s', async () => {
    const { visitor } = await newMember(app);
    const older = await newDesk(app, visitor);
    const newer = await newDesk(app, visitor);
    await patch({ title: 'The older one' }, older);

    const { guides } = (await visitor.get('/api/v1/me/guides')).body as { guides: GuideSummary[] };

    expect(guides).toMatchObject([
      { id: older.guideId, title: 'The older one', status: 'draft', hasDraft: true },
      { id: newer.guideId, title: null },
    ]);
  });
});

describe('a live guide', () => {
  it('changes on a copy, and stays as it is', async () => {
    const live = await newDesk(app);
    const day = await live.addDay({ title: 'Alfama', notes: 'Wear good shoes.' });
    const stop = await live.addStop(day.id, {
      notes: 'Go early.',
      placeRef: 'N1',
      price: { amountMinor: 500, currency: 'USD' },
    });
    await live.visitor
      .put(live.at(`draft/stops/${stop.id}/photos`))
      .send({ photoIds: [await live.addPhoto(), await live.addPhoto()] });
    await live.visitor.put(live.at('draft/preview-stops')).send({ stopIds: [stop.id] });
    await patch({ generalTips: 'Tips.', budgetTips: 'More tips.', styles: ['city'] }, live);
    await publish(app, live);
    const before = await live.read();
    expect(before.isEditable).toBe(false);

    const answer = await live.visitor.post(live.at('draft'));

    const draft = answer.body as GuideDraft;
    expect(answer.status).toBe(200);
    expect(withoutIds(draft)).toEqual(withoutIds({ ...before, isEditable: true }));
    expect(draft.days[0]?.id).not.toBe(before.days[0]?.id);

    // Asking again gives the same draft, and only the copy changes.
    await patch({ title: 'Another title' }, live);
    expect((await live.visitor.post(live.at('draft'))).body).toMatchObject({
      title: 'Another title',
      days: [{ id: draft.days[0]?.id }],
    });

    await live.visitor.delete(live.at('draft'));
    expect(await live.read()).toEqual(before);
  });

  it('has every column copied, also those nobody sees', async () => {
    const live = await newDesk(app);
    await live.addStop((await live.addDay({ notes: 'Rain' })).id, { notes: 'Go early.' });
    await patch({ generalTips: 'Tips.', budget: { amountMinor: 100, currency: 'USD' } }, live);
    await publish(app, live);
    await live.visitor.post(live.at('draft'));

    for (const table of ['guide_versions', 'guide_days', 'guide_stops']) {
      const [first, second, ...others] = await rowsOf(table, live.guideId);

      expect(first).toBeDefined();
      expect(second).toEqual(first);
      expect(others).toEqual([]);
    }
  });

  it('makes one copy when asked twice at once', async () => {
    const live = await newDesk(app);
    await publish(app, live);

    const answers = await Promise.all([
      live.visitor.post(live.at('draft')),
      live.visitor.post(live.at('draft')),
    ]);

    const [first, second] = answers.map(({ body }) => (body as GuideDraft).days[0]?.id);
    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    expect(first).toBe(second);
  });

  it('gets a new price without a draft', async () => {
    const live = await newDesk(app);
    await publish(app, live);

    await live.visitor.put(live.at('price')).send({ priceCents: 2000 });

    expect((await live.read()).priceCents).toBe(2000);
  });
});

/** The rows of a guide's versions, without what makes each version another one. */
const rowsOf = async (table: string, guideId: string) => {
  const version = table === 'guide_versions' ? 'id' : 'version_id';
  const rows = await app.database.query<{ row: object }>(
    ROLES.owner,
    `SELECT to_jsonb(part) - ARRAY['id', 'version_id', 'day_id', 'number', 'state', 'created_at',
       'updated_at', 'published_at'] AS row
     FROM app.${table} part
     WHERE ${version} IN (SELECT id FROM app.guide_versions WHERE guide_id = $1)`,
    [guideId],
  );

  return rows.map(({ row }) => row);
};

/** Links to photos are the same for an hour: the tests don't wait for the next one. */
const withoutIds = ({ days, ...facts }: GuideDraft) => ({
  ...facts,
  days: days.map(({ stops, ...day }) => ({
    ...day,
    id: '',
    stops: stops.map((stop) => ({ ...stop, id: '', dayId: '' })),
  })),
});

describe('throwing a draft away', () => {
  it('takes a guide that was never published with it', async () => {
    const { visitor, at, addDay, addStop } = await newDesk(app);
    await addStop((await addDay()).id);

    expect((await visitor.delete(at('draft'))).status).toBe(200);

    expect((await visitor.get(at('editor'))).status).toBe(404);
  });
});
