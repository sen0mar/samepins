import type { Db } from '@samepins/db';
import { createPurchasesRepository } from './purchases.repository';
import {
  createPurchasesService,
  type PurchasesService,
  type PurchasesServiceDeps,
} from './purchases.service';

export { createLibrary, libraryRoutes } from './library';
export { createPurchaseNotes, type PurchaseFacts, type PurchaseNotes } from './purchase-notes';
export type { PurchaseRow } from './purchases.repository';
export { purchasesRoutes } from './purchases.routes';
export type { PurchasesService } from './purchases.service';

export const createPurchases = (
  deps: Omit<PurchasesServiceDeps, 'repo'> & { db: Db },
): PurchasesService =>
  createPurchasesService({ ...deps, repo: createPurchasesRepository(deps.db) });
