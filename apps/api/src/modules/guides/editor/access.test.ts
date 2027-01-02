import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newDesk, publish, refusalOf, VIEWPOINT, type Desk } from '../../../test/editor';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../../test/sign-in-app';

let app: TestApp;
let desk: Desk;
let dayId: string;
let stopId: string;

beforeAll(async () => {
  app = await startTestApp();
  desk = await newDesk(app);
  dayId = (await desk.addDay()).id;
  stopId = (await desk.addStop(dayId)).id;
});

afterAll(async () => {
  await app.stop();
});

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Ask = [Method, () => string, (() => object)?];

const DRAFT_ROUTES: Ask[] = [
  ['patch', () => 'draft', () => ({ summary: 'Mine now' })],
  ['post', () => 'draft/days', () => ({})],
  ['put', () => 'draft/days/order', () => ({ dayIds: [dayId] })],
  ['patch', () => `draft/days/${dayId}`, () => ({ title: 'Mine now' })],
  ['post', () => `draft/days/${dayId}/stops`, () => VIEWPOINT],
  ['patch', () => `draft/days/${dayId}/stops/${stopId}`, () => ({ name: 'Mine now' })],
  ['put', () => `draft/stops/${stopId}/photos`, () => ({ photoIds: [] })],
  ['put', () => 'draft/preview-stops', () => ({ stopIds: [stopId] })],
  ['delete', () => `draft/days/${dayId}/stops/${stopId}`],
  ['delete', () => `draft/days/${dayId}`],
  ['delete', () => 'draft'],
];

const ROUTES: Ask[] = [
  ['get', () => 'editor'],
  ['post', () => 'draft'],
  ['put', () => 'price', () => ({ priceCents: 500 })],
  ...DRAFT_ROUTES,
];

const named = (asks: Ask[]) =>
  asks.map((ask) => ({ name: `${ask[0]} ${ask[1]().replaceAll('undefined', ':id')}`, ask }));

const send = (visitor: Visitor, { at }: Desk, [method, path, body]: Ask) =>
  visitor[method](at(path())).send(body?.());

describe("someone else's guide", () => {
  it.each(named(ROUTES))('is not there: $name', async ({ ask }) => {
    const { visitor } = await newMember(app);
    const before = await desk.read();

    expect(refusalOf(await send(visitor, desk, ask))).toEqual([404, 'NOT_FOUND']);

    expect(await desk.read()).toEqual(before);
  });

  it.each(named(ROUTES))('asks to sign in first: $name', async ({ ask }) => {
    expect((await send(app.visitor(), desk, ask)).status).toBe(401);
  });

  it('gives nothing of itself to a draft of your own', async () => {
    const mine = await newDesk(app);
    const day = await mine.addDay();

    const asks: [Method, string, object?][] = [
      ['patch', `draft/days/${dayId}`, { title: 'Mine now' }],
      ['delete', `draft/days/${dayId}`],
      ['post', `draft/days/${dayId}/stops`, VIEWPOINT],
      ['patch', `draft/days/${day.id}/stops/${stopId}`, { name: 'Mine now' }],
      ['patch', `draft/days/${dayId}/stops/${stopId}`, { dayId: day.id }],
      ['delete', `draft/days/${dayId}/stops/${stopId}`],
      ['put', `draft/stops/${stopId}/photos`, { photoIds: [] }],
      ['put', 'draft/preview-stops', { stopIds: [stopId] }],
    ];
    const before = await desk.read();

    for (const [method, path, body] of asks) {
      const answer = await mine.visitor[method](mine.at(path)).send(body);

      expect([path, ...refusalOf(answer)]).toEqual([path, 404, 'NOT_FOUND']);
    }
    expect(await desk.read()).toEqual(before);
  });
});

describe('a guide that is live, without a draft', () => {
  let live: Desk;

  beforeAll(async () => {
    live = await newDesk(app);
    await publish(app, live);
  });

  it.each(named(DRAFT_ROUTES))('never changes: $name', async ({ ask }) => {
    const before = await live.read();

    expect(refusalOf(await send(live.visitor, live, ask))).toEqual([409, 'NO_DRAFT']);

    expect(await live.read()).toEqual(before);
  });
});

it('answers 404 for a guide that never was', async () => {
  const answer = await desk.visitor.get(`/api/v1/guides/${randomUUID()}/editor`);

  expect(refusalOf(answer)).toEqual([404, 'NOT_FOUND']);
});
