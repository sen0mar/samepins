import { ROLES } from '@samepins/db';
import type { EditorStop } from '@samepins/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newDesk, refusalOf, VIEWPOINT, type Desk } from '../../../test/editor';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../../test/sign-in-app';

let app: TestApp;
let visitor: Visitor;
let desk: Desk;

beforeAll(async () => {
  app = await startTestApp();
  ({ visitor } = await newMember(app));
});

beforeEach(async () => {
  desk = await newDesk(app, visitor);
});

afterAll(async () => {
  await app.stop();
});

const daysNow = async () => (await desk.read()).days.map(({ title }) => title);

const stopsNow = async () =>
  (await desk.read()).days.map(({ stops }) => stops.map(({ name }) => name).join(''));

const lengthOf = async ({ guideId }: Desk) =>
  (
    await app.database.query<{ length_days: number | null }>(
      ROLES.owner,
      'SELECT length_days FROM app.guide_versions WHERE guide_id = $1',
      [guideId],
    )
  )[0]?.length_days;

describe('days', () => {
  it('come at the end, and count for the length of the trip', async () => {
    await desk.addDay({ title: 'A' });
    await desk.addDay({ title: 'B' });

    expect(await daysNow()).toEqual(['A', 'B']);
    expect(await lengthOf(desk)).toBe(2);
  });

  it('change one field at a time', async () => {
    const day = await desk.addDay({ title: 'A', notes: 'Rain' });

    const answer = await visitor.patch(desk.at(`draft/days/${day.id}`)).send({ title: 'B' });

    expect(answer.body).toEqual({ id: day.id, title: 'B', notes: 'Rain' });
  });

  it('take another order', async () => {
    const [a, b, c] = [
      await desk.addDay({ title: 'A' }),
      await desk.addDay({ title: 'B' }),
      await desk.addDay({ title: 'C' }),
    ];

    const answer = await visitor
      .put(desk.at('draft/days/order'))
      .send({ dayIds: [c.id, a.id, b.id] });

    expect(answer.status).toBe(200);
    expect(await daysNow()).toEqual(['C', 'A', 'B']);
  });

  it('keep their order when the list is not the one of now', async () => {
    const a = await desk.addDay({ title: 'A' });
    await desk.addDay({ title: 'B' });

    const answer = await visitor.put(desk.at('draft/days/order')).send({ dayIds: [a.id] });

    expect(refusalOf(answer)).toEqual([409, 'DRAFT_CHANGED']);
    expect(await daysNow()).toEqual(['A', 'B']);
  });

  it('move up when one before them goes, with its stops', async () => {
    const a = await desk.addDay({ title: 'A' });
    const b = await desk.addDay({ title: 'B' });
    await desk.addStop(a.id, { name: 'x' });
    await desk.addStop(b.id, { name: 'y' });

    await visitor.delete(desk.at(`draft/days/${a.id}`));
    await desk.addDay({ title: 'C' });

    expect(await daysNow()).toEqual(['B', 'C']);
    expect(await stopsNow()).toEqual(['y', '']);
    expect(await lengthOf(desk)).toBe(2);
  });

  it('have no length once the last one is gone', async () => {
    const day = await desk.addDay();

    await visitor.delete(desk.at(`draft/days/${day.id}`));

    expect(await lengthOf(desk)).toBeNull();
  });

  it('are never more than 90, even all at once', async () => {
    for (let day = 1; day < 90; day++) await desk.addDay();

    const answers = await Promise.all(
      [1, 2].map(() => visitor.post(desk.at('draft/days')).send({})),
    );

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(answers.map(refusalOf)).toContainEqual([409, 'GUIDE_FULL']);
  });
});

describe('stops', () => {
  const change = ({ id, dayId }: EditorStop, patch: object) =>
    visitor.patch(desk.at(`draft/days/${dayId}/stops/${id}`)).send(patch);

  it('change one field at a time', async () => {
    const stop = await desk.addStop((await desk.addDay()).id, { notes: 'Go early.' });

    const answer = await change(stop, { name: 'Another name' });

    expect(answer.body).toEqual({ ...stop, name: 'Another name' });
  });

  it('have a price in the currency paid, and in euros', async () => {
    const stop = await desk.addStop((await desk.addDay()).id, {
      price: { amountMinor: 10_585, currency: 'USD' },
    });
    expect(stop.price).toEqual({ amountMinor: 10_585, currency: 'USD', eurCents: 10_000 });

    expect((await change(stop, { price: null })).body).toMatchObject({ price: null });
  });

  it('lose the name the search gave their pin when the pin moves', async () => {
    const stop = await desk.addStop((await desk.addDay()).id, { placeRef: 'N1' });
    const location = { latitude: 1, longitude: 2 };

    expect((await change(stop, { name: 'x' })).body).toMatchObject({ placeRef: 'N1' });
    expect((await change(stop, { location })).body).toMatchObject({ location, placeRef: null });
    expect((await change(stop, { location, placeRef: 'N2' })).body).toMatchObject({
      placeRef: 'N2',
    });
  });

  it.each([
    ['to another place in the day', { position: 1 }, ['cab', '']],
    ['past the end of the day', { position: 50 }, ['abc', '']],
    ['to the end of another day', { toOther: true }, ['ab', 'c']],
  ])('move %s', async (_what, { toOther, position }: Record<string, unknown>, expected) => {
    const [one, two] = [await desk.addDay(), await desk.addDay()];
    await desk.addStop(one.id, { name: 'a' });
    await desk.addStop(one.id, { name: 'b' });
    const c = await desk.addStop(one.id, { name: 'c' });

    const answer = await change(c, { position, ...(toOther === true && { dayId: two.id }) });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ dayId: toOther ? two.id : one.id });
    expect(await stopsNow()).toEqual(expected);
  });

  it('close the gap they leave behind, and can go between two others', async () => {
    const [one, two] = [await desk.addDay(), await desk.addDay()];
    const a = await desk.addStop(one.id, { name: 'a' });
    await desk.addStop(one.id, { name: 'b' });
    await desk.addStop(two.id, { name: 'c' });
    await desk.addStop(two.id, { name: 'd' });

    await change(a, { dayId: two.id, position: 2 });
    await desk.addStop(one.id, { name: 'e' });

    expect(await stopsNow()).toEqual(['be', 'cad']);
  });

  it('close the gap of one that goes', async () => {
    const day = await desk.addDay();
    const a = await desk.addStop(day.id, { name: 'a' });
    await desk.addStop(day.id, { name: 'b' });

    await visitor.delete(desk.at(`draft/days/${day.id}/stops/${a.id}`));
    await desk.addStop(day.id, { name: 'c' });

    expect(await stopsNow()).toEqual(['bc']);
  });

  it('are never more than 50 on a day', async () => {
    const [full, other] = [await desk.addDay(), await desk.addDay()];
    for (let stop = 1; stop <= 50; stop++) await desk.addStop(full.id);
    const extra = await desk.addStop(other.id);

    const added = await visitor.post(desk.at(`draft/days/${full.id}/stops`)).send(VIEWPOINT);
    const moved = await change(extra, { dayId: full.id });

    expect(refusalOf(added)).toEqual([409, 'GUIDE_FULL']);
    expect(refusalOf(moved)).toEqual([409, 'GUIDE_FULL']);
  });
});

describe('preview stops', () => {
  const show = (...stopIds: string[]) =>
    visitor.put(desk.at('draft/preview-stops')).send({ stopIds });

  const shown = async () =>
    (await desk.read()).days
      .flatMap(({ stops }) => stops)
      .filter((stop) => stop.previewPosition)
      .sort((a, b) => (a.previewPosition ?? 0) - (b.previewPosition ?? 0))
      .map(({ name }) => name)
      .join('');

  it('are exactly the ones in the list, in its order', async () => {
    const day = await desk.addDay();
    const a = await desk.addStop(day.id, { name: 'a' });
    const b = await desk.addStop(day.id, { name: 'b' });
    const c = await desk.addStop(day.id, { name: 'c' });

    await show(a.id, b.id);
    expect(await shown()).toBe('ab');
    await show(c.id, b.id, a.id);
    expect(await shown()).toBe('cba');
    await show();
    expect(await shown()).toBe('');
  });

  it('are never an 18+ place', async () => {
    const day = await desk.addDay();
    const bar = await desk.addStop(day.id, { name: 'a', isAdult: true });
    const park = await desk.addStop(day.id, { name: 'b' });
    await show(park.id);

    expect(refusalOf(await show(park.id, bar.id))).toEqual([422, 'ADULT_STOP_IN_PREVIEW']);
    expect(await shown()).toBe('b');

    // One that becomes an 18+ place leaves the preview.
    const answer = await visitor
      .patch(desk.at(`draft/days/${day.id}/stops/${park.id}`))
      .send({ isAdult: true });
    expect(answer.body).toMatchObject({ isAdult: true, previewPosition: null });
  });

  it('are 5 at most', async () => {
    const day = await desk.addDay();
    const ids: string[] = [];
    for (let stop = 0; stop < 6; stop++) ids.push((await desk.addStop(day.id)).id);

    expect((await show(...ids)).status).toBe(400);
    expect((await show(...ids.slice(1))).status).toBe(200);
  });
});
