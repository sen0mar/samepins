import { toEurCents, type Currency } from '@samepins/shared';
import type { FxRepository, Rate } from './fx.repository';

export interface InEuros {
  /** Null when we have no rate for the currency: the amount is then only shown as it is. */
  eurCents: number | null;
  /** The day of the rate. Null for euros, which need none. */
  rateDate: string | null;
}

export interface FxService {
  /** The newest rate of each currency but the euro. */
  latest: () => Promise<Rate[]>;
  /** About how much this is in euros, with the newest rate. */
  inEuros: (money: { amountMinor: number; currency: Currency }) => Promise<InEuros>;
}

export const createFxService = (repo: FxRepository): FxService => ({
  latest: repo.findLatest,

  inEuros: async (money) => {
    if (money.currency === 'EUR') return { eurCents: money.amountMinor, rateDate: null };

    const rate = (await repo.findLatest()).find(({ currency }) => currency === money.currency);

    return rate
      ? { eurCents: toEurCents(money, rate.perEur), rateDate: rate.date }
      : { eurCents: null, rateDate: null };
  },
});
