import { AUTH_EMAIL_QUEUE, ROLES } from '@samepins/db';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import pino from 'pino';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { EmailMessage } from '../../integrations/email';
import { createAuthEmails } from './auth-emails';
import { createJobQueue, type JobQueue } from './job-queue';

let database: TestDatabase;
let jobs: JobQueue;
let sendEmail: ReturnType<typeof createAuthEmails>;
const sent: EmailMessage[] = [];
const send = vi.fn((message: EmailMessage) => {
  sent.push(message);

  return Promise.resolve(undefined);
});

beforeAll(async () => {
  database = await createTestDatabase();
  jobs = createJobQueue({
    databaseUrl: database.urlFor(ROLES.app),
    logger: pino({ level: 'silent' }),
  });
  sendEmail = createAuthEmails({ jobs, sender: { send } });
  await jobs.start();
});

afterAll(async () => {
  await jobs.stop();
  await database.drop();
});

it('writes the email in the language of the person, and tries again when sending fails', async () => {
  send.mockRejectedValueOnce(new Error('SES is busy'));

  await sendEmail({
    to: 'ana@example.com',
    language: 'es',
    content: { template: 'verification-code', code: '482913' },
  });

  await vi.waitFor(
    () => {
      expect(sent).toHaveLength(1);
    },
    { timeout: 20_000, interval: 200 },
  );
  expect(sent[0]).toMatchObject({ to: 'ana@example.com', subject: 'Tu código de Samepins' });
  expect(sent[0]?.text).toContain('482913');
}, 30_000);

it('keeps nothing of the failure that names the person', async () => {
  const jobs = await database.query<{ output: unknown }>(
    ROLES.app,
    'SELECT output FROM pgboss.job WHERE name = $1',
    [AUTH_EMAIL_QUEUE],
  );

  expect(JSON.stringify(jobs)).not.toContain('ana@example.com');
});
