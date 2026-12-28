import {
  BrowserClient,
  defaultStackParser,
  linkedErrorsIntegration,
  makeFetchTransport,
} from '@sentry/browser';
import type { ErrorEvent, StackFrame } from '@sentry/core';
import { allowedEvent, COLLECT_NOTHING, nameOf } from './allowed-event';
import { callsOnly } from './calls-only';
import { createLimit } from './limit';
import type { ErrorTracker } from './server';

export interface BrowserTrackerOptions {
  dsn: string;
  release: string | undefined;
  /** What the address of each file of ours starts with. */
  ourFiles: string;
  /** Whether this error may still be sent today, counting all visitors. */
  maySend: (name: string) => Promise<boolean>;
}

/**
 * Sends errors of the browser to Sentry (docs/frontend/platform.md "Errors in the browser"). About
 * 23 kB, so a page loads this file only once it has an error to send.
 */
export function createBrowserTracker({
  dsn,
  release,
  ourFiles,
}: BrowserTrackerOptions): ErrorTracker['report'] {
  // Per visit: the page's memory is gone with it.
  const mayPass = createLimit({ most: 5, everyMs: Infinity });

  const client = new BrowserClient({
    dsn,
    ...(release && { release }),
    environment: 'production',
    integrations: [linkedErrorsIntegration()],
    stackParser: callsOnly(defaultStackParser),
    transport: makeFetchTransport,
    sendClientReports: false,
    dataCollection: COLLECT_NOTHING,
    beforeSend(event) {
      const ours = ourPart(allowedEvent(event), ourFiles);

      return ours && mayPass(nameOf(ours)) ? ours : null;
    },
  });
  client.init();

  return (error, where = {}) => {
    client.captureException(error, {
      originalException: error,
      captureContext: { tags: { part: 'browser', ...where } },
    });
  };
}

/**
 * Null for an error that isn't about our code: visitors' extensions cause many. A script inside a
 * page has the page's address as its file, which may be private, so only our own files keep theirs.
 */
function ourPart(event: ErrorEvent, ourFiles: string): ErrorEvent | null {
  const values = event.exception?.values ?? [];
  const isOurs = ({ filename }: StackFrame) => filename?.startsWith(ourFiles) ?? false;
  if (!values.some(({ stacktrace }) => stacktrace?.frames?.some(isOurs))) return null;

  for (const { stacktrace } of values) {
    for (const frame of stacktrace?.frames ?? []) {
      if (!isOurs(frame)) frame.filename = '(not our file)';
    }
  }

  return event;
}
