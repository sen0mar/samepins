import type { Db } from '@samepins/db';
import { createPreviewRepository } from './preview.repository';
import {
  createPreviewService,
  type GuidePreviews,
  type GuidePreviewsDeps,
} from './preview.service';

export { guidePreviewRoutes } from './preview.routes';
export type { GuideOnSale, GuidePreviews } from './preview.service';

export const createGuidePreviews = (
  deps: Omit<GuidePreviewsDeps, 'repo'> & { db: Db },
): GuidePreviews => createPreviewService({ ...deps, repo: createPreviewRepository(deps.db) });
