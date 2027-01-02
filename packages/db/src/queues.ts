import pg from 'pg';
import { PgBoss, type ConstructorOptions, type QueueOptions } from 'pg-boss';
import { ROLES } from './roles';

const SCHEMA = 'pgboss';

/** Emails of the sign-in part (docs/backend/async-and-emails.md "Jobs"). */
export const AUTH_EMAIL_QUEUE = 'auth.send-email';

/** The emails in `app.email_log`, one job each: it only holds the id of its row. */
export const EMAIL_QUEUE = 'email.send';

/** The files of photos that no longer exist here. */
export const DELETE_FILES_QUEUE = 's3.delete-objects';

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

const QUEUES: Record<string, QueueOptions> = {
  // A job can hold a code or a reset link (1 hour) that opens an account: so it is deleted about
  // 2 minutes after its email has left, and 10 minutes after it was made if none could leave.
  [AUTH_EMAIL_QUEUE]: {
    retryLimit: 3,
    retryDelay: 5,
    retryBackoff: true,
    expireInSeconds: MINUTE,
    retentionSeconds: 10 * MINUTE,
    deleteAfterSeconds: MINUTE,
  },
  [EMAIL_QUEUE]: {
    retryLimit: 5,
    retryDelay: 30,
    retryBackoff: true,
    expireInSeconds: MINUTE,
    deleteAfterSeconds: 7 * DAY,
  },
  [DELETE_FILES_QUEUE]: {
    retryLimit: 5,
    retryDelay: 30,
    retryBackoff: true,
    expireInSeconds: MINUTE,
    deleteAfterSeconds: 7 * DAY,
  },
};

/**
 * Creates or upgrades pg-boss's own tables and our queues, as the owner role. Part of the
 * migration step, so the app never needs the right to change the structure.
 */
export async function prepareQueues(ownerUrl: string): Promise<void> {
  const boss = new PgBoss({
    connectionString: ownerUrl,
    schema: SCHEMA,
    max: 1,
    supervise: false,
    schedule: false,
  });
  let failure: unknown;
  boss.on('error', (error) => {
    failure ??= error;
  });

  try {
    await boss.start();

    for (const [name, options] of Object.entries(QUEUES)) {
      await boss.createQueue(name, options);
      await boss.updateQueue(name, options);
    }
  } finally {
    await boss.stop({ graceful: false });
  }

  if (failure) throw new Error('pg-boss could not prepare its tables', { cause: failure });

  await letTheAppUseThem(ownerUrl);
}

/** Rows only: no right to create, change or drop a table. */
async function letTheAppUseThem(ownerUrl: string): Promise<void> {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();

  try {
    await client.query(`GRANT USAGE ON SCHEMA ${SCHEMA} TO ${ROLES.app}`);
    await client.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${SCHEMA} TO ${ROLES.app}`,
    );
  } finally {
    await client.end();
  }
}

/** pg-boss as the app role: everything that would change its tables is off. */
export function queueSettings(appUrl: string): ConstructorOptions {
  return {
    connectionString: appUrl,
    schema: SCHEMA,
    max: 2,
    migrate: false,
    createSchema: false,
    schedule: false,
    reindex: false,
    persistQueueStats: false,
    // How often finished jobs are deleted. By default once a day, whatever the queue asks for.
    maintenanceIntervalSeconds: MINUTE,
  };
}
