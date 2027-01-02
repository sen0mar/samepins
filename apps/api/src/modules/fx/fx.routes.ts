import { getExchangeRates } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { FxService } from './fx.service';

export const fxRoutes = (fx: FxService): ImplementedRoute[] => [
  implement(getExchangeRates, async () => ({ rates: await fx.latest() })),
];
