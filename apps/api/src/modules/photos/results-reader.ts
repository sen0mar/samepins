import { setTimeout as sleep } from 'node:timers/promises';
import type { Logger } from 'pino';
import type { PhotoMessage, PhotoQueue } from '../../integrations/photos';
import type { ResultsService } from './results.service';

/** How long to leave a queue alone that doesn't answer. */
const PAUSE_MS = 5000;

export interface ResultsReader {
  /** Ends the wait for messages, after those that are being read. */
  stop: () => Promise<void>;
}

export interface ResultsReaderDeps extends ResultsService {
  queue: PhotoQueue;
  logger: Logger;
  pauseMs?: number;
}

/** Listens to the photo Lambda, for as long as the API runs. */
export function createResultsReader(deps: ResultsReaderDeps): ResultsReader {
  const { queue, readResult, logger, pauseMs = PAUSE_MS } = deps;
  const stopping = new AbortController();
  const { signal } = stopping;
  const isStopping = () => signal.aborted;

  const read = async ({ body, done }: PhotoMessage) => {
    try {
      await readResult(body);
      await done();
    } catch (error) {
      // Left in the queue, so it comes back. After 3 tries SQS puts it with the failed ones.
      logger.error({ err: error }, 'a photo message could not be read');
    }
  };

  const listen = async () => {
    while (!isStopping()) {
      try {
        for (const message of await queue.receive(signal)) await read(message);
      } catch (error) {
        if (isStopping()) return;

        logger.error({ err: error }, 'the photo queue has a problem');
        await sleep(pauseMs, undefined, { signal }).catch(() => undefined);
      }
    }
  };

  const listening = listen();

  return {
    stop: () => {
      stopping.abort();

      return listening;
    },
  };
}
