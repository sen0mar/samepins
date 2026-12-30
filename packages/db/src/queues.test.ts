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

/** As if the jobs were done, and the last clean-up was, this long ago. */
async function letMinutesPass(minutes: number): Promise<void> {
  const ago = `now() - interval '${String(minutes)} minutes'`;

  await database.query(ROLES.app, `UPDATE pgboss.job SET completed_on = ${ago}`);
  await database.query(ROLES.app, `UPDATE pgboss.queue SET maintain_on = ${ago}`);
}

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

  it('really delete that email, within minutes of the last clean-up', async () => {
    const boss = new PgBoss(queueSettings(database.urlFor(ROLES.app)));
    await boss.start();
    await boss.send(AUTH_EMAIL_QUEUE, { code: '123456' });
    const [job] = await boss.fetch(AUTH_EMAIL_QUEUE);
    await boss.complete(AUTH_EMAIL_QUEUE, job?.id ?? '');
    await boss.supervise();

    await letMinutesPass(3);
    await boss.supervise();
    await boss.stop({ graceful: false });

    const left = await database.query(ROLES.app, 'SELECT id FROM pgboss.job WHERE id = $1', [
      job?.id,
    ]);
    expect(left).toEqual([]);
  });

  it('survive every later release', async () => {
    await expect(runMigrations(database.urlFor(ROLES.owner))).resolves.toBeUndefined();
  });
});
