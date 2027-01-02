import type { Db } from '@samepins/db';
import { createCleanUpRepository } from './clean-up.repository';
import { createPhotoCleanUp, type CleanUpDeps } from './clean-up.service';

export { deletePhotoFiles } from './delete-files.job';
export { createPhotoLinks, type PhotoLinks, type PhotoUrls } from './photo-links';
export { photosInUse, type PhotosInUse } from './photos-in-use.service';
export { photosRoutes } from './photos.routes';
export { createPhotos, type Photos } from './photos';
export { createResultsReader } from './results-reader';

/** What the job `housekeeping` does about photos. */
export const createCleanUp = ({ db, ...deps }: Omit<CleanUpDeps, 'repo'> & { db: Db }) =>
  createPhotoCleanUp({ ...deps, repo: createCleanUpRepository(db) });
