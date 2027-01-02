import type { PhotoStatus } from '@samepins/shared';
import type { UploadProblem } from './photo-problem';

export type UploadState =
  | { step: 'waiting' | 'converting' | 'processing' }
  | { step: 'uploading'; percent: number }
  | { step: 'ready'; photo: PhotoStatus }
  | { step: 'failed'; problem: UploadProblem };

export interface UploadItem {
  key: string;
  /** What the photo is for on the page, such as a stop's id: one queue serves them all. */
  place: string;
  /** The file's name, as the person knows it. */
  name: string;
  state: UploadState;
}

/** What is on the screen: a new list at each change, as React's `useSyncExternalStore` wants. */
export function createUploadList() {
  const listeners = new Set<() => void>();
  let items: readonly UploadItem[] = [];

  const change = (next: readonly UploadItem[]) => {
    items = next;
    for (const listener of listeners) listener();
  };

  return {
    items: () => items,

    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => void listeners.delete(listener);
    },

    add: (added: readonly UploadItem[]) => {
      change([...items, ...added]);
    },

    remove: (key: string) => {
      change(items.filter((item) => item.key !== key));
    },

    /** Nothing happens if the photo was removed in the meantime. */
    set: (key: string, state: UploadState) => {
      change(items.map((item) => (item.key === key ? { ...item, state } : item)));
    },
  };
}
