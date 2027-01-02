import { ROLES } from '@samepins/db';
import { CURRENCIES, type ExchangeRates } from '@samepins/shared';
import { captureLines } from '@samepins/test-utils';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DailyRates } from '../../integrations/ecb';
import { newMember, startTestApp, type TestApp, type Visitor } from '../../test/sign-in-app';
import { createFx, createFxUpdate } from '.';

let app: TestApp;
let visitor: Visitor;

beforeAll(async () => {
  app = await startTestApp();
  ({ visitor } = await newMember(app));
});

afterAll(async () => {
  await app.stop();
});

const bring = (rates: DailyRates, logger = pino({ level: 'silent' })) =>
  createFxUpdate({
    db: app.db,
    source: { newest: () => Promise.resolve(rates) },
    logger,
  })();

const rateOf = async (currency: string) => {
  const { rates } = (await visitor.get('/api/v1/fx/latest')).body as ExchangeRates;

  return rates.find((rate) => rate.currency === currency);
};

describe('the exchange rates', () => {
  it('are there for every currency from the start', async () => {
    const answer = await visitor.get('/api/v1/fx/latest');

    expect(answer.status).toBe(200);
    expect((answer.body as ExchangeRates).rates).toHaveLength(CURRENCIES.length - 1);
  });

  it('are for people who are signed in', async () => {
    expect((await app.visitor().get('/api/v1/fx/latest')).status).toBe(401);
  });

  it('are the newest of each currency, also of one the bank has dropped', async () => {
    const before = await rateOf('TRY');

    await bring({ date: '2027-01-04', rates: [{ currency: 'USD', perEur: 1.1 }] });
    await bring({ date: '2026-12-01', rates: [{ currency: 'USD', perEur: 9 }] });

    expect(await rateOf('USD')).toEqual({ currency: 'USD', perEur: 1.1, date: '2027-01-04' });
    expect(await rateOf('TRY')).toEqual(before);
  });

  it('can come twice for a day: the last one counts', async () => {
    await bring({ date: '2027-01-05', rates: [{ currency: 'GBP', perEur: 0.8 }] });
    await bring({ date: '2027-01-05', rates: [{ currency: 'GBP', perEur: 0.81 }] });

    expect(await rateOf('GBP')).toMatchObject({ perEur: 0.81 });
  });

  it("leave out currencies we don't use, and say which of ours are missing", async () => {
    const { stream, lines } = captureLines<{ level: number; missing?: string[] }>();

    await bring({ date: '2027-01-06', rates: [{ currency: 'XXX', perEur: 2 }] }, pino(stream));

    expect(lines[0]?.level).toBe(40);
    expect(lines[0]?.missing).toContain('USD');
    expect(await rateOf('XXX')).toBeUndefined();
  });
});

describe('an amount in euros', () => {
  const fx = () => createFx(app.db);

  it('uses the newest rate, and remembers its day', async () => {
    await bring({ date: '2027-02-01', rates: [{ currency: 'JPY', perEur: 200 }] });

    await expect(fx().inEuros({ amountMinor: 10_000, currency: 'JPY' })).resolves.toEqual({
      eurCents: 5000,
      rateDate: '2027-02-01',
    });
  });

  it('needs no rate for euros', async () => {
    await expect(fx().inEuros({ amountMinor: 1234, currency: 'EUR' })).resolves.toEqual({
      eurCents: 1234,
      rateDate: null,
    });
  });

  it('is unknown without a rate', async () => {
    await app.database.query(ROLES.owner, `DELETE FROM app.exchange_rates WHERE currency = 'ZAR'`);

    await expect(fx().inEuros({ amountMinor: 100, currency: 'ZAR' })).resolves.toEqual({
      eurCents: null,
      rateDate: null,
    });
  });
});
