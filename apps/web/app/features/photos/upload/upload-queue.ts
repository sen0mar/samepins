import type { PHOTO_PURPOSES, PhotoStatus } from '@samepins/shared';
import { describeUploadError } from './photo-problem';
import { discard, sendPhoto, type Job } from './send-photo';
import { createUploadList, type UploadItem } from './upload-list';
import { createPhotoWatch } from './watch-photos';

export type { UploadItem };

/** More would only make each of them slower. */
const AT_ONCE = 3;

export interface UploadQueueOptions {
  purpose: (typeof PHOTO_PURPOSES)[number];
  /** The photo is clean, and may now be put where it belongs. */
  onReady?: (item: UploadItem, photo: PhotoStatus) => void;
}

/** Sends photos, 3 at a time, and waits until each is clean. It knows nothing about React. */
export class UploadQueue {
  readonly #options: UploadQueueOptions;
  readonly #list = createUploadList();
  readonly #jobs = new Map<string, Job>();
  #isStarted = false;

  readonly #watch = createPhotoWatch({
    onFailed: (key, error) => {
      this.#fail(key, error);
    },
    onReady: (key, photo) => {
      this.#list.set(key, { step: 'ready', photo });
      const item = this.items().find((one) => one.key === key);
      if (item) this.#options.onReady?.(item, photo);
    },
  });

  readonly items = this.#list.items;
  readonly subscribe = this.#list.subscribe;

  constructor(options: UploadQueueOptions) {
    this.#options = options;
  }

  /** Returns how to stop. What is on its way is dropped, and sent again after the next start. */
  start(): () => void {
    this.#isStarted = true;
    window.addEventListener('online', this.#next);
    this.#watch.start();
    this.#next();

    return () => {
      this.#isStarted = false;
      window.removeEventListener('online', this.#next);
      this.#watch.stop();
      for (const { sending } of this.#jobs.values()) sending?.abort();
    };
  }

  add(files: readonly File[], place: string): void {
    const added = files.map((file) => ({ key: crypto.randomUUID(), file }));

    for (const { key, file } of added) this.#jobs.set(key, { file });
    this.#list.add(
      added.map(({ key, file }) => ({ key, place, name: file.name, state: { step: 'waiting' } })),
    );
    this.#next();
  }

  retry(key: string): void {
    this.#list.set(key, { step: 'waiting' });
    this.#next();
  }

  /** Off the list, and deleted. */
  remove(key: string): void {
    const job = this.#take(key);

    if (job?.sending) job.sending.abort();
    else if (job) void discard(job);
  }

  /** Off the list, and kept: it is where it belongs now. */
  release(key: string): void {
    this.#take(key);
  }

  #take(key: string): Job | undefined {
    const job = this.#jobs.get(key);
    this.#jobs.delete(key);
    this.#watch.forget(key);
    this.#list.remove(key);

    return job;
  }

  #fail(key: string, error: unknown): void {
    this.#list.set(key, { step: 'failed', problem: describeUploadError(error) });
  }

  readonly #next = (): void => {
    if (!this.#isStarted || !navigator.onLine) return;

    const busy = [...this.#jobs.values()].filter(({ sending }) => sending).length;
    const waiting = this.items().filter(({ state }) => state.step === 'waiting');

    for (const { key } of waiting.slice(0, Math.max(0, AT_ONCE - busy))) {
      const job = this.#jobs.get(key);
      if (job && !job.sending) void this.#send(key, job);
    }
  };

  async #send(key: string, job: Job): Promise<void> {
    const sending = new AbortController();
    job.sending = sending;

    try {
      const photoId = await sendPhoto(job, {
        purpose: this.#options.purpose,
        signal: sending.signal,
        onState: (state) => {
          this.#list.set(key, state);
        },
      });

      if (this.#jobs.has(key)) {
        this.#list.set(key, { step: 'processing' });
        this.#watch.watch(key, photoId);
      }
    } catch (error) {
      if (!sending.signal.aborted && navigator.onLine) this.#fail(key, error);
      // Without a connection it isn't the photo's fault.
      else this.#list.set(key, { step: 'waiting' });
    }

    delete job.sending;
    if (!this.#jobs.has(key)) void discard(job);
    this.#next();
  }
}
