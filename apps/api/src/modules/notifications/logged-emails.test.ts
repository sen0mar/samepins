import { ROLES } from '@samepins/db';
import pino from 'pino';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { EmailMessage } from '../../integrations/email';
import { newOwner } from '../../test/checkout';
import { addSampleGuide } from '../../test/sample-guide';
import { startTestApp, type TestApp } from '../../test/sign-in-app';
import { createJobQueue, type JobQueue } from './job-queue';
import { sendLoggedEmails } from './logged-emails';

let app: TestApp;
let jobs: JobQueue;
const send = vi.fn<(message: EmailMessage) => Promise<string | undefined>>();

beforeAll(async () => {
  app = await startTestApp({ sendJob: (queue, data, tx) => jobs.send(queue, data, tx) });
  await addSampleGuide(app);
  jobs = createJobQueue({
    databaseUrl: app.database.urlFor(ROLES.app),
    logger: pino({ level: 'silent' }),
  });
  sendLoggedEmails({ db: app.db, jobs, sender: { send }, contentOf: app.contentOf });
  await jobs.start();
});

afterAll(async () => {
  await jobs.stop();
  await app.stop();
});

beforeEach(() => {
  send.mockReset().mockResolvedValue('ses-1');
});

const logOf = async (userId: string) =>
  (
    await app.database.query<Record<string, unknown>>(
      ROLES.app,
      'SELECT * FROM app.email_log WHERE user_id = $1',
      [userId],
    )
  )[0];

const logOnce = (userId: string, status: string) =>
  vi.waitFor(
    async () => {
      expect(await logOf(userId)).toMatchObject({ status });
    },
    { timeout: 20_000, interval: 200 },
  );

it('sends the receipt of a purchase, and keeps that it did', async () => {
  const { id, email, purchaseId } = await newOwner(app);

  await logOnce(id, 'sent');

  expect(send).toHaveBeenCalledTimes(1);
  const [message] = send.mock.calls[0] ?? [];
  expect(message?.to).toBe(email);
  expect(message?.text).toContain(purchaseId);
  expect(message?.text).toContain('€8.00');
  expect(message?.text).toContain('Test purchase');
  // Word for word what they ticked.
  expect(message?.text).toContain('I want immediate access to this guide.');
  expect(message?.html).toContain(
    'http://samepins.test/library/g/SampLeLsbn/sample-3-days-in-lisbon-and-sintra',
  );
  expect(await logOf(id)).toMatchObject({
    ses_message_id: 'ses-1',
    sent_at: expect.any(Date) as Date,
  });
}, 30_000);

it('sends nothing to an account that has gone', async () => {
  // Its owner leaves between paying and the email.
  const waiting = vi.spyOn(jobs, 'send').mockResolvedValue();
  const { id } = await newOwner(app);
  const [queue = '', job = {}] = waiting.mock.calls[0] ?? [];
  waiting.mockRestore();
  await app.database.query(
    ROLES.owner,
    'UPDATE app.profiles SET deleted_at = now() WHERE user_id = $1',
    [id],
  );

  await jobs.send(queue, job);

  await logOnce(id, 'suppressed');
  expect(send).not.toHaveBeenCalled();
}, 30_000);
