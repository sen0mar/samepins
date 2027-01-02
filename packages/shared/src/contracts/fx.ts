import { CURRENCIES } from '../constants/currencies';
import { z } from '../zod';
import { defineContract } from './contract';

const exchangeRatesSchema = z
  .object({
    rates: z.array(
      z.object({
        currency: z.enum(CURRENCIES),
        /** How much of it one euro buys. */
        perEur: z.number().positive(),
        /** The day of the rate: the last one the European Central Bank has published. */
        date: z.iso.date(),
      }),
    ),
  })
  .meta({ id: 'ExchangeRates' });

export type ExchangeRates = z.infer<typeof exchangeRatesSchema>;

export const getExchangeRates = defineContract({
  method: 'get',
  path: '/api/v1/fx/latest',
  auth: 'user',
  summary: 'The newest exchange rates, the euro left out',
  response: exchangeRatesSchema,
});
