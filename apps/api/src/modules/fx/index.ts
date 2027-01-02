import type { Db } from '@samepins/db';
import { createFxRepository } from './fx.repository';
import { createFxService, type FxService } from './fx.service';
import { createRatesUpdate, type RatesUpdate, type RatesUpdateDeps } from './rates-update.service';

export { fxRoutes } from './fx.routes';
export type { FxService, InEuros } from './fx.service';

export const createFx = (db: Db): FxService => createFxService(createFxRepository(db));

export const createFxUpdate = ({
  db,
  ...deps
}: Omit<RatesUpdateDeps, 'repo'> & { db: Db }): RatesUpdate =>
  createRatesUpdate({ ...deps, repo: createFxRepository(db) });
