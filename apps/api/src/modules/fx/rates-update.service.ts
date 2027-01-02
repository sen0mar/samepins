import { CURRENCIES, type Currency } from '@samepins/shared';
import type { Logger } from 'pino';
import type { RatesSource } from '../../integrations/ecb';
import type { FxRepository } from './fx.repository';

/** Brings in the bank's newest rates. Doing it twice, or on a day without new ones, is fine. */
export type RatesUpdate = () => Promise<void>;

export interface RatesUpdateDeps {
  repo: FxRepository;
  source: RatesSource;
  logger: Logger;
}

export const createRatesUpdate =
  ({ repo, source, logger }: RatesUpdateDeps): RatesUpdate =>
  async () => {
    const { date, rates } = await source.newest();
    const ours = rates.flatMap(({ currency, perEur }) =>
      isOurs(currency) ? { currency, perEur, date } : [],
    );
    const isMissing = (currency: Currency) =>
      currency !== 'EUR' && !ours.some((rate) => rate.currency === currency);
    const missing = CURRENCIES.filter(isMissing);

    if (ours.length > 0) await repo.save(ours);
    // The bank has dropped a currency: its last rate stays in use until someone looks at it.
    if (missing.length > 0) logger.warn({ date, missing }, 'no new rate for some currencies');

    logger.info({ date, rates: ours.length }, 'exchange rates are up to date');
  };

const isOurs = (currency: string): currency is Currency =>
  (CURRENCIES as readonly string[]).includes(currency);
