import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import { PgBoss } from 'pg-boss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from './migrate';
import { AUTH_EMAIL_QUEUE, queueSettings } from './queues';
import { ROLES } from './roles';

let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => {
  await database.drop();
});

describe('the job queues', () => {
  it('are used by the app, which can not change their structure', async () => {
    const errors: unknown[] = [];
    const boss = new PgBoss(queueSettings(database.urlFor(ROLES.app)));
    boss.on('error', (error) => errors.push(error));
    await boss.start();

    await boss.send(AUTH_EMAIL_QUEUE, { hello: 'you' });
    const [job] = await boss.fetch<{ hello: string }>(AUTH_EMAIL_QUEUE);
    await boss.complete(AUTH_EMAIL_QUEUE, job?.id ?? '');
    await boss.supervise();
    await boss.stop({ graceful: false });

    expect(job?.data).toEqual({ hello: 'you' });
    expect(errors).toEqual([]);
    await expect(database.query(ROLES.app, 'CREATE TABLE pgboss.nope (id int)')).rejects.toThrow(
      /permission denied/,
    );
  });

  it('forget an email with a code soon after it is sent, and give up on it soon', async () => {
    const [queue] = await database.query<Record<string, number>>(
      ROLES.app,
      'SELECT retry_limit, retention_seconds, deletion_seconds FROM pgboss.queue WHERE name = $1',
      [AUTH_EMAIL_QUEUE],
    );

    expect(queue).toEqual({ retry_limit: 3, retention_seconds: 600, deletion_seconds: 60 });
  });

  it('survive every later release', async () => {
    await expect(runMigrations(database.urlFor(ROLES.owner))).resolves.toBeUndefined();
  });
});
