import { DELETE_FILES_QUEUE } from '@samepins/db';
import type { Logger } from 'pino';
import type { SendJob } from '../notifications';
import type { CleanUpRepository } from './clean-up.repository';
import type { DeleteFilesJob } from './delete-files.job';

/** More than an hour ever brings. What is left waits for the next run. */
const MAX_PER_RUN = 500;

export interface CleanUpDeps {
  repo: CleanUpRepository;
  sendJob: SendJob;
  logger: Logger;
}

/**
 * Forgets and deletes what we promise not to keep. The place of a photo first, because the privacy
 * policy gives it 24 hours. Running it twice changes nothing.
 */
export const createPhotoCleanUp =
  ({ repo, sendJob, logger }: CleanUpDeps) =>
  async (): Promise<void> => {
    const placesForgotten = await repo.forgetOldGps();
    logger.info({ placesForgotten }, 'forgot where photos were taken');

    const photosDeleted = await repo.deleteUseless(MAX_PER_RUN, async (photoIds, tx) => {
      for (const photoId of photoIds) {
        await sendJob(DELETE_FILES_QUEUE, { photoId } satisfies DeleteFilesJob, tx);
      }
    });
    logger.info({ photosDeleted }, 'deleted photos nobody uses');
  };
