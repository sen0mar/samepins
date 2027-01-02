import { CURRENCIES } from '@samepins/shared';
import { useTestDatabase } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../roles';

const database = useTestDatabase();

const asApp = <Row extends object>(sql: string) => database.query<Row>(ROLES.app, sql);

const addRate = (currency: string, perEur: number) =>
  asApp(`INSERT INTO app.exchange_rates VALUES ('2027-01-04', '${currency}', ${String(perEur)})`);

describe('the exchange rates', () => {
  it('start with one for every currency but the euro', async () => {
    const rates = await asApp<{ currency: string }>('SELECT currency FROM app.exchange_rates');

    expect(rates.map(({ currency }) => currency).sort()).toEqual(
      CURRENCIES.filter((currency) => currency !== 'EUR').sort(),
    );
  });

  it('are added and corrected by the app, never deleted', async () => {
    await addRate('USD', 1.06);
    await asApp(`UPDATE app.exchange_rates SET per_eur = 1.07 WHERE currency = 'USD'`);

    await expect(asApp('DELETE FROM app.exchange_rates')).rejects.toThrow(/permission denied/);
  });

  it.each([
    ['USD', 0, 'exchange_rates_per_eur_check'],
    ['XXX', 2, 'exchange_rates_currency_check'],
  ])('refuse %s at %d', async (currency, perEur, constraint) => {
    await expect(addRate(currency, perEur)).rejects.toThrow(constraint);
  });
});
