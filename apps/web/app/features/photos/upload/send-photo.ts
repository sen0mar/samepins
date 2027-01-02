import type { PHOTO_PURPOSES } from '@samepins/shared';
import { browserApi } from '~/lib/api';
import { postFile } from './post-file';
import { preparePhoto } from './prepare-photo';
import type { UploadState } from './upload-list';

export interface Job {
  file: File;
  /** While it is on its way: how to drop it. */
  sending?: AbortController;
  /** Known once the API has said where to send the file. */
  photoId?: string;
}

interface SendOptions {
  purpose: (typeof PHOTO_PURPOSES)[number];
  signal: AbortSignal;
  onState: (state: UploadState) => void;
}

/** From the file on the device to the bucket. Gives the photo's id. */
export async function sendPhoto(
  job: Job,
  { purpose, signal, onState }: SendOptions,
): Promise<string> {
  // A new try: what the last one left is of no use.
  await discard(job);

  const { file, contentType } = await preparePhoto(job.file, () => {
    onState({ step: 'converting' });
  });
  signal.throwIfAborted();

  onState({ step: 'uploading', percent: 0 });
  const upload = await browserApi('post', '/api/v1/photos/uploads', {
    body: { purpose, contentType, bytes: file.size },
  });
  job.photoId = upload.photoId;
  signal.throwIfAborted();

  await postFile(upload, file, {
    signal,
    onProgress: (percent) => {
      onState({ step: 'uploading', percent });
    },
  });

  return upload.photoId;
}

/** Deletes what was sent. If that fails, the clean-up of unused photos does it later. */
export async function discard(job: Job): Promise<void> {
  const { photoId } = job;
  if (!photoId) return;

  delete job.photoId;
  await browserApi('delete', '/api/v1/photos/:id', { params: { id: photoId } }).catch(
    () => undefined,
  );
}
