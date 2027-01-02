import type { Db } from '@samepins/db';
import { createContentRepository } from './content.repository';
import {
  createGuideContentsService,
  type GuideContents,
  type GuideContentsDeps,
} from './full-content.service';

export { createContentRepository, type ContentRepository } from './content.repository';
export type { PhotoRow, StopPhotoRow } from './content.repository';
export type { GuideContents } from './full-content.service';
export { present, priceOf, toFacts, toPhoto, toStops } from './to-answer';

export const createGuideContents = ({
  db,
  ...deps
}: Omit<GuideContentsDeps, 'repo'> & { db: Db }): GuideContents =>
  createGuideContentsService({ ...deps, repo: createContentRepository(db) });
