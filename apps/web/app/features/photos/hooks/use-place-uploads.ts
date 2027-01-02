import { useState, useSyncExternalStore } from 'react';
import type { UploadItem, UploadQueue } from '../upload/upload-queue';

const NOTHING: readonly UploadItem[] = [];

export interface PlaceUploadsOptions {
  queue: Pick<UploadQueue, 'items' | 'subscribe' | 'add' | 'retry' | 'remove'>;
  place: string;
  /** How many more photos fit there, with those on the list already counted. */
  room: number;
}

/** The photos of one place, and a way to add more, as long as they fit. */
export function usePlaceUploads({ queue, place, room }: PlaceUploadsOptions) {
  const items = useSyncExternalStore(queue.subscribe, queue.items, () => NOTHING);
  const isOnline = useSyncExternalStore(
    watchConnection,
    () => navigator.onLine,
    () => true,
  );
  const [fitted, setFitted] = useState<number>();

  const add = (files: readonly File[]) => {
    setFitted(files.length > room ? room : undefined);
    queue.add(files.slice(0, room), place);
  };

  return {
    items: items.filter((item) => item.place === place),
    isOnline,
    add,
    /** How many of the last ones fitted, if some didn't. */
    fitted,
  };
}

function watchConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);

  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
