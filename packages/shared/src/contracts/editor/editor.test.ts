import { describe, expect, it } from 'vitest';
import { addStop, changeDraft, changeStop, setGuidePrice, setStopPhotos } from '.';

const ID = '019b0000-0000-7000-8000-000000000001';

const STOP = {
  name: 'Miradouro da Graça',
  location: { latitude: 38.7164, longitude: -9.1316 },
  city: 'Lisbon',
  country: 'PT',
  category: 'see',
};

describe('a change to the facts of a trip', () => {
  it('only says what changes', () => {
    expect(changeDraft.body.parse({ travelMonth: 5 })).toEqual({ travelMonth: 5 });
  });

  it('counts an empty text as none', () => {
    expect(changeDraft.body.parse({ summary: '  ' })).toEqual({ summary: null });
  });

  it.each([
    ['a title of 4 characters', { title: 'Lisb' }],
    ['a title of 4 characters that JavaScript counts as 5', { title: 'Rio🌴' }],
    ['a summary of 601', { summary: 'a'.repeat(601) }],
    ['general tips of 3,001', { generalTips: 'a'.repeat(3001) }],
    ['budget tips of 1,501', { budgetTips: 'a'.repeat(1501) }],
    ['a country twice', { countries: ['PT', 'PT'] }],
    ['a country that is no code', { countries: ['Portugal'] }],
    ['four styles', { styles: ['city', 'food', 'solo', 'beach'] }],
    ['a budget of nothing', { budget: { amountMinor: 0, currency: 'EUR' } }],
    ['a currency nobody has a rate for', { budget: { amountMinor: 1, currency: 'VND' } }],
  ])('is refused with %s', (_what, body) => {
    expect(changeDraft.body.safeParse(body).success).toBe(false);
  });
});

describe('a stop', () => {
  it('needs a name, a pin, a city, a country and a category', () => {
    expect(addStop.body.parse(STOP)).toEqual(STOP);

    for (const field of Object.keys(STOP)) {
      expect(addStop.body.safeParse({ ...STOP, [field]: undefined }).success).toBe(false);
    }
  });

  it.each([
    ['a pin outside the globe', { location: { latitude: 91, longitude: 0 } }],
    ['notes of 2,001 characters', { notes: 'a'.repeat(2001) }],
    ['a price below nothing', { price: { amountMinor: -1, currency: 'EUR' } }],
  ])('is refused with %s', (_what, change) => {
    expect(addStop.body.safeParse({ ...STOP, ...change }).success).toBe(false);
  });

  it('changes piece by piece, and can move', () => {
    const body = { dayId: ID, position: 2 };

    expect(changeStop.body.parse(body)).toEqual(body);
    expect(changeStop.body.safeParse({ position: 0 }).success).toBe(false);
  });

  it('has 10 photos at most, none of them twice', () => {
    const ids = (count: number) =>
      Array.from({ length: count }, (_, index) => ID.slice(0, -2) + String(10 + index));
    const isFine = (photoIds: string[]) => setStopPhotos.body.safeParse({ photoIds }).success;

    expect([isFine([]), isFine(ids(10))]).toEqual([true, true]);
    expect([isFine(ids(11)), isFine([ID, ID])]).toEqual([false, false]);
  });
});

it.each([
  [500, true],
  [5000, true],
  [400, false],
  [5100, false],
  [1250, false],
])('a price of %i cents: %s', (priceCents, isFine) => {
  expect(setGuidePrice.body.safeParse({ priceCents }).success).toBe(isFine);
});
