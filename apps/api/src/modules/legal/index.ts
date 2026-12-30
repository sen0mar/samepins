import type { Db } from '@samepins/db';
import { createLegalRepository } from './legal.repository';
import { createLegalService, type LegalService } from './legal.service';

export { legalRoutes } from './legal.routes';
export type { LegalService } from './legal.service';

export const createLegal = (db: Db): LegalService =>
  createLegalService({ repo: createLegalRepository(db) });
