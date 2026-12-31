import type { Db } from '@samepins/db';
import { createSellersRepository } from './sellers.repository';
import {
  createSellersService,
  type SellersService,
  type SellersServiceDeps,
} from './sellers.service';

export { sellersRoutes } from './sellers.routes';
export type { SellersService, Till } from './sellers.service';

export const createSellers = (
  deps: Omit<SellersServiceDeps, 'repo'> & { db: Db },
): SellersService => createSellersService({ ...deps, repo: createSellersRepository(deps.db) });
