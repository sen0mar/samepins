import { createEcbRates } from '../integrations/ecb';
import { createFxUpdate } from '../modules/fx';
import { withDatabase } from './with-database';

/** Weekdays at 17:00 in Paris: the European Central Bank has published its rates by then. */
export const updateRates = withDatabase(({ db, logger }) =>
  createFxUpdate({ db, source: createEcbRates(), logger })(),
);
