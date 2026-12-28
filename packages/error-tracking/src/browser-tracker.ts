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

const ADDRESS = /(?:https?:)?\/\/[^\s"<>]+/gi;

export interface BrowserTrackerOptions {
  dsn: string;
  release: string | undefined;
  /** What the address of each file of ours starts with. */
  ourFiles: string;
  /** The page the visitor is on, as its address calls it. */
  pagePath: () => string;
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
  pagePath,
  maySend,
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
    async beforeSend(event) {
      const ours = ourPart(allowedEvent(event), { ourFiles, pagePath: pagePath() });
      if (!ours || !mayPass(nameOf(ours))) return null;

      const isAllowed = await maySend(await hash(nameOf(ours))).catch(() => false);

      return isAllowed ? ours : null;
    },
  });
  client.init();

  return (error, where = {}) => {
    try {
      client.captureException(error, {
        originalException: error,
        captureContext: { tags: { part: 'browser', ...where } },
      });
    } catch {
      // An error about an error would only be reported again.
    }
  };
}

/** The same error has the same one for every visitor, and nobody can read the error in it. */
async function hash(name: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name));

  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Null for an error that isn't about our code: visitors' extensions cause many. The address of a page
 * may be private, so only our own files keep theirs, in the calls (a script inside a page has the
 * page's address as its file) and in the message.
 */
function ourPart(
  event: ErrorEvent,
  { ourFiles, pagePath }: { ourFiles: string; pagePath: string },
): ErrorEvent | null {
  const values = event.exception?.values ?? [];
  const isOurs = ({ filename }: StackFrame) => filename?.startsWith(ourFiles) ?? false;
  if (!values.some(({ stacktrace }) => stacktrace?.frames?.some(isOurs))) return null;

  for (const exception of values) {
    const message = (exception.value ?? '').replace(ADDRESS, (address) =>
      address.startsWith(ourFiles) ? address : '<address>',
    );
    // On the home page it is only a slash.
    exception.value = pagePath === '/' ? message : message.replaceAll(pagePath, '<address>');

    for (const frame of exception.stacktrace?.frames ?? []) {
      if (!isOurs(frame)) frame.filename = '(not our file)';
    }
  }

  return event;
}
