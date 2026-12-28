import { createStackParser, createTransport, linkedErrorsIntegration } from '@sentry/core';
import { nodeStackLineParser, ServerRuntimeClient } from '@sentry/core/server';
import { setTimeout as sleep } from 'node:timers/promises';
import { allowedEvent, COLLECT_NOTHING, nameOf } from './allowed-event';
import { callsOnly } from './calls-only';
import { createLimit } from './limit';

export { stopOnCrash } from './crash';
export { createLimit } from './limit';

export interface ErrorTrackerOptions {
  /** Where to send errors. Nothing is sent without it (local, tests, CI). */
  dsn: string | undefined;
  /** The released version, which is the image's tag. */
  release: string | undefined;
  /** Which part of the app this is. */
  part: string;
  /** Takes out of an error what only this app knows to be private. */
  clean?: (error: unknown) => unknown;
}

/** Where it happened, as the code names it: never an address, which may hold private data. */
export type Where = Partial<Record<'route' | 'requestId', string>>;

export interface ErrorTracker {
  /** Sends an error, without waiting. It never throws. */
  report: (error: unknown, where?: Where) => void;
  /** The same just before the program stops: waits until it is sent, for a second at most. */
  reportLast: (error: unknown, where?: Where) => Promise<void>;
}

// Even if every limit were reached every day, two API pods and the web pod together would send about
// the 5,000 events a month of Sentry's free plan, crashes included (one an hour per pod: crash.ts).
const MOST_A_DAY = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_WAIT_MS = 1_000;
const ANSWER_WAIT_MS = 5_000;

/**
 * Sends the errors of a Node program to Sentry (docs/backend/cross-cutting.md "Sentry").
 *
 * Built from the core of Sentry's client: the whole `@sentry/node` needs 29 MB more per pod, for
 * tracing and for reading requests, which we don't want.
 */
export function createErrorTracker(options: ErrorTrackerOptions): ErrorTracker | undefined {
  const { dsn, clean = (error: unknown) => error } = options;
  if (!dsn || !URL.canParse(dsn)) return undefined;

  const client = createClient({ ...options, dsn });

  const capture = (error: unknown, where: Where, handled: boolean) => {
    try {
      const cleaned = clean(error);
      client.captureException(cleaned, {
        originalException: cleaned,
        mechanism: { handled },
        captureContext: { tags: { part: options.part, ...where } },
      });
    } catch {
      // An error about an error must not become a second one. The log has the first.
    }
  };

  return {
    report: (error, where = {}) => {
      capture(error, where, true);
    },
    async reportLast(error, where = {}) {
      capture(error, where, false);
      await Promise.race([client.flush(LAST_WAIT_MS), sleep(LAST_WAIT_MS)]);
    },
  };
}

function createClient({ dsn, release }: ErrorTrackerOptions & { dsn: string }) {
  const mayPass = createLimit({ most: MOST_A_DAY, everyMs: DAY_MS });

  const client = new ServerRuntimeClient({
    dsn,
    ...(release && { release }),
    environment: 'production',
    platform: 'node',
    integrations: [linkedErrorsIntegration()],
    stackParser: callsOnly(createStackParser(nodeStackLineParser())),
    transport: (options) => createTransport(options, ({ body }) => send(options.url, body)),
    sendClientReports: false,
    dataCollection: COLLECT_NOTHING,
    beforeSend(event, { mechanism }) {
      const allowed = allowedEvent(event);
      const isCrash = mechanism?.handled === false;

      return isCrash || mayPass(nameOf(allowed)) ? allowed : null;
    },
  });
  client.init();

  return client;
}

async function send(url: string, body: string | Uint8Array) {
  const response = await fetch(url, {
    method: 'POST',
    body: typeof body === 'string' ? body : Buffer.from(body),
    signal: AbortSignal.timeout(ANSWER_WAIT_MS),
  });
  // Read to the end, or the connection stays open.
  await response.arrayBuffer();

  return {
    statusCode: response.status,
    // Sentry says here that it wants no more for a while.
    headers: {
      'x-sentry-rate-limits': response.headers.get('X-Sentry-Rate-Limits'),
      'retry-after': response.headers.get('Retry-After'),
    },
  };
}
