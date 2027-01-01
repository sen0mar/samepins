import type { Db } from '@samepins/db';
import { createContentRepository } from '../content';
import { createPreviewRepository } from './preview.repository';
import {
  createPreviewService,
  type GuidePreviews,
  type GuidePreviewsDeps,
} from './preview.service';

export { guidePreviewRoutes } from './preview.routes';
export type { GuideOnSale, GuidePreviews } from './preview.service';

export const createGuidePreviews = (
  deps: Omit<GuidePreviewsDeps, 'repo' | 'content'> & { db: Db },
): GuidePreviews =>
  createPreviewService({
    ...deps,
    repo: createPreviewRepository(deps.db),
    content: createContentRepository(deps.db),
  });
