import type { ErrorTracker } from './server';

export interface BrowserTrackerOptions {
  dsn: string;
  release: string | undefined;
  /** What the address of each file of ours starts with. */
  ourFiles: string;
}

export const createBrowserTracker: (options: BrowserTrackerOptions) => ErrorTracker['report'] =
  () => () =>
    undefined;
