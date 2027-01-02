import type { PhotoUpload } from '@samepins/shared';
import { PhotoProblem } from './photo-problem';

interface PostOptions {
  signal: AbortSignal;
  onProgress: (percent: number) => void;
}

/** Sends the file straight to the bucket. Not with `fetch`, which can't say how far it is. */
export function postFile(
  { url, fields }: PhotoUpload,
  file: Blob,
  { signal, onProgress }: PostOptions,
): Promise<void> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  form.append('file', file);

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () => {
      reject(new PhotoProblem('sending'));
    };

    request.upload.addEventListener('progress', ({ loaded, total }) => {
      if (total > 0) onProgress(Math.floor((loaded / total) * 100));
    });
    request.addEventListener('load', () => {
      if (request.status < 300) resolve();
      else fail();
    });
    request.addEventListener('error', fail);
    request.addEventListener('abort', fail);
    signal.addEventListener('abort', () => {
      request.abort();
    });

    request.open('POST', url);
    request.send(form);
  });
}
