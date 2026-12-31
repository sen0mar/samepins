import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../test/sign-in-app';
import { ageOn } from './age';

let app: TestApp;

beforeAll(async () => {
  app = await startTestApp();
});

afterAll(async () => {
  await app.stop();
});

const give = (visitor: Visitor, birthDate: string) =>
  visitor.put('/api/v1/me/birth-date').send({ birthDate });

const yearsAgo = (years: number) => {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCDate(date.getUTCDate() - 2);

  return date.toISOString().slice(0, 10);
};

describe('an age', () => {
  it.each([
    ['the day before a birthday', '2026-12-29', 17],
    ['on the birthday', '2026-12-30', 18],
    ['the day after', '2026-12-31', 18],
  ])('counts whole years: %s', (_when, today, age) => {
    expect(ageOn('2008-12-30', new Date(`${today}T12:00:00Z`))).toBe(age);
  });
});

describe('PUT /me/birth-date', () => {
  it('says whether somebody is an adult, and never shows the date', async () => {
    const { visitor } = await newMember(app);
    expect((await visitor.get('/api/v1/me')).body).toMatchObject({ isAdult: null });

    const response = await give(visitor, yearsAgo(30));

    expect(response.body).toMatchObject({ isAdult: true });
    expect(response.text).not.toContain(yearsAgo(30));
    expect((await visitor.get('/api/v1/me')).body).toMatchObject({ isAdult: true });
  });

  it('takes a person of 16, who is not an adult', async () => {
    const { visitor } = await newMember(app);

    expect((await give(visitor, yearsAgo(16))).body).toMatchObject({ isAdult: false });
  });

  it('is set once', async () => {
    const { visitor } = await newMember(app);
    await give(visitor, yearsAgo(16));

    const second = await give(visitor, yearsAgo(30));

    expect(second.body).toMatchObject({ status: 409, code: 'BIRTH_DATE_SET' });
    expect((await visitor.get('/api/v1/me')).body).toMatchObject({ isAdult: false });
  });

  it.each([
    ['a date that cannot be right for an account', yearsAgo(10)],
    ['a date in the future', yearsAgo(-5)],
    ['a date nobody alive was born on', '1850-01-01'],
    ['no date at all', 'yesterday'],
  ])('refuses %s, so a typing mistake is not kept forever', async (_what, birthDate) => {
    const { visitor } = await newMember(app);

    const response = await give(visitor, birthDate);

    expect(response.body).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
    expect((await visitor.get('/api/v1/me')).body).toMatchObject({ isAdult: null });
  });
});
