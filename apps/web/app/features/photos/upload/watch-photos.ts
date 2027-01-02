import { PHOTO_IDS_MAX, type PhotoStatus } from '@samepins/shared';
import { browserApi } from '~/lib/api';
import { PhotoProblem } from './photo-problem';

const EVERY_MS = 2000;

/** Photos can stand in line at AWS (docs/infra/decisions-app.md "Photos"), but not for this long. */
const GIVE_UP_MS = 10 * 60 * 1000;

interface Watching {
  photoId: string;
  since: number;
}

export interface WatchCallbacks {
  onReady: (key: string, photo: PhotoStatus) => void;
  onFailed: (key: string, problem: PhotoProblem) => void;
}

/** Asks the API every 2 seconds how the photos that arrived are doing, all in one question. */
export function createPhotoWatch({ onReady, onFailed }: WatchCallbacks) {
  const watched = new Map<string, Watching>();
  let isStarted = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const settle = (key: string, { since }: Watching, photo: PhotoStatus | undefined) => {
    if (photo?.status === 'uploading' && Date.now() - since < GIVE_UP_MS) return;

    watched.delete(key);
    if (photo?.status === 'ready') onReady(key, photo);
    else onFailed(key, new PhotoProblem(photo?.status === 'uploading' ? 'slow' : 'rejected'));
  };

  const look = async () => {
    const asked = [...watched].slice(0, PHOTO_IDS_MAX);

    try {
      const ids = asked.map(([, { photoId }]) => photoId).join(',');
      const { photos } = await browserApi('get', '/api/v1/photos', { query: { ids } });

      for (const [key, watching] of asked) {
        const photo = photos.find(({ id }) => id === watching.photoId);
        // Else it was removed while we asked.
        if (watched.get(key) === watching) settle(key, watching, photo);
      }
    } catch {
      // No answer says nothing about the photos: ask again, but not for ever.
      for (const [key, { since }] of asked) {
        if (Date.now() - since >= GIVE_UP_MS && watched.delete(key)) {
          onFailed(key, new PhotoProblem('slow'));
        }
      }
    }
  };

  const plan = () => {
    if (!isStarted || timer !== undefined || watched.size === 0) return;

    timer = setTimeout(() => {
      void look().then(() => {
        timer = undefined;
        plan();
      });
    }, EVERY_MS);
  };

  return {
    start: () => {
      isStarted = true;
      plan();
    },

    /** It still knows its photos, for the next start. */
    stop: () => {
      isStarted = false;
      clearTimeout(timer);
      timer = undefined;
    },

    watch: (key: string, photoId: string) => {
      watched.set(key, { photoId, since: Date.now() });
      plan();
    },

    forget: (key: string) => void watched.delete(key),
  };
}
