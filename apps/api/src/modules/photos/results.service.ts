import { DELETE_FILES_QUEUE } from '@samepins/db';
import { photoReadySchema, type PhotoReady } from '@samepins/shared';
import type { Logger } from 'pino';
import type { SendJob } from '../notifications';
import type { DeleteFilesJob } from './delete-files.job';
import type { PhotosRepository } from './photos.repository';

export interface ResultsService {
  /**
   * Writes down what the photo Lambda says about a photo. Hearing it again changes nothing: a queue
   * may say things twice. Throws if it makes no sense.
   */
  readResult: (message: string) => Promise<void>;
}

export interface ResultsDeps {
  repo: PhotosRepository;
  sendJob: SendJob;
  logger: Logger;
}

export function createResultsService({ repo, sendJob, logger }: ResultsDeps): ResultsService {
  return {
    readResult: async (message) => {
      const result = parse(message);
      const { photoId } = result;

      if (result.status === 'failed') {
        logger.info({ photoId, reason: result.error }, 'a photo could not be cleaned');
      }

      const isNews =
        result.status === 'ready' ? await repo.markReady(result) : await repo.markFailed(photoId);
      if (isNews || (await repo.exists(photoId))) return;

      // Deleted while it was being cleaned: its files came after the job that deletes them.
      await sendJob(DELETE_FILES_QUEUE, { photoId } satisfies DeleteFilesJob);
    },
  };
}

/** A message may say where a photo was taken, so an error about one never repeats it. */
function parse(message: string): PhotoReady {
  let content: unknown;

  try {
    content = JSON.parse(message);
  } catch {
    throw new Error('A photo message is not JSON');
  }

  const result = photoReadySchema.safeParse(content);
  if (result.success) return result.data;

  const fields = result.error.issues.map(({ path }) => path.join('.'));
  throw new Error(`A photo message is wrong about: ${fields.join(', ')}`);
}
