import { DELETE_FILES_QUEUE } from '@samepins/db';
import type { PhotoStorage } from '../../integrations/photos';
import type { JobQueue } from '../notifications';

/** The files of a photo that is no longer in the database. */
export interface DeleteFilesJob {
  photoId: string;
}

/** Does the jobs that deleted photos leave behind. */
export function deletePhotoFiles(jobs: Pick<JobQueue, 'work'>, storage: PhotoStorage): void {
  jobs.work<DeleteFilesJob>(DELETE_FILES_QUEUE, ({ data }) => storage.deleteFiles(data.photoId));
}
