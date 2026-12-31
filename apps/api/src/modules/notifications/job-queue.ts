import { queueSettings, type Tx } from '@samepins/db';
import { sql } from 'drizzle-orm';
import { fromDrizzle, PgBoss, type JobWithMetadata } from 'pg-boss';
import type { Logger } from 'pino';

interface Job<Data> {
  data: Data;
  /** After this one, nobody tries again. */
  isLastTry: boolean;
}

export interface JobQueue {
  /** Says who does the jobs of a queue. Before `start`. */
  work: <Data extends object>(queue: string, handle: (job: Job<Data>) => Promise<void>) => void;
  /** Keeps trying while the database is down. Resolves once jobs can run. */
  start: () => Promise<void>;
  /** With `tx`, the job only exists if that transaction succeeds. */
  send: (queue: string, data: object, tx?: Tx) => Promise<void>;
  /** Finishes the jobs that are running, then closes the connections. */
  stop: () => Promise<void>;
}

export interface JobQueueDeps {
  databaseUrl: string;
  logger: Logger;
}

/** Work to do after an answer, kept in Postgres: any pod takes it, and tries again if it fails. */
export function createJobQueue({ databaseUrl, logger }: JobQueueDeps): JobQueue {
  const boss = new PgBoss(queueSettings(databaseUrl));
  boss.on('error', (error) => {
    logger.error({ err: error }, 'the job queue has a problem');
  });
  boss.on('warning', ({ message }) => {
    logger.warn({ reason: message }, 'the job queue has a warning');
  });

  const workers: (() => Promise<unknown>)[] = [];
  let started: Promise<unknown> = Promise.resolve();
  let isStopping = false;

  return {
    work: <Data extends object>(queue: string, handle: (job: Job<Data>) => Promise<void>) => {
      workers.push(() =>
        boss.work(queue, { includeMetadata: true }, async ([job]: JobWithMetadata<Data>[]) => {
          if (!job) return;

          try {
            await handle({ data: job.data, isLastTry: job.retryCount >= job.retryLimit });
          } catch (error) {
            logger.error({ err: error, queue, jobId: job.id }, 'a job failed');
            throw error;
          }
        }),
      );
    },

    start: async () => {
      started = boss.start({ attempts: Number.MAX_SAFE_INTEGER });

      try {
        await started;
        await Promise.all(workers.map((work) => work()));
      } catch (error) {
        // Stopping ends the tries, which is no problem. Anything else can't get better by itself.
        if (!isStopping) throw error;
      }
    },

    send: async (queue, data, tx) => {
      await started;
      await boss.send(queue, data, tx ? { db: fromDrizzle(tx, sql) } : {});
    },

    stop: () => {
      isStopping = true;

      return boss.stop({ graceful: true, timeout: 5000 });
    },
  };
}
