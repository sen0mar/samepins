import { EMAIL_QUEUE, type Db, type Tx } from '@samepins/db';
import type { EmailContent } from '@samepins/emails';
import type { EmailSender } from '../../integrations/email';
import {
  createEmailLogRepository,
  type NewLoggedEmail,
  type WaitingEmail,
} from './email-log.repository';
import type { JobQueue } from './job-queue';
import { write } from './write-email';

interface EmailJob {
  /** Its row in `email_log`. The queue holds nothing about the person. */
  emailId: string;
}

/** Puts a job in a queue. With `tx`, in the same transaction as what it is about. */
export type SendJob = (queue: string, data: object, tx?: Tx) => Promise<void>;

/**
 * Logs an email and queues it, in the transaction of what it is about: either both happen or
 * neither. Asked for twice, it leaves once.
 */
export type Notify = (email: NewLoggedEmail, tx: Tx) => Promise<void>;

export function createNotify({ db, sendJob }: { db: Db; sendJob: SendJob }): Notify {
  const repo = createEmailLogRepository(db);

  return async (email, tx) => {
    const emailId = await repo.add(email, tx);

    if (emailId) await sendJob(EMAIL_QUEUE, { emailId } satisfies EmailJob, tx);
  };
}

export interface LoggedEmailsDeps {
  db: Db;
  jobs: JobQueue;
  sender: EmailSender;
  /** What an email says, looked up when it is sent. */
  contentOf: (email: WaitingEmail) => Promise<EmailContent>;
}

/** Sends the emails of `notify`. */
export function sendLoggedEmails({ db, jobs, sender, contentOf }: LoggedEmailsDeps): void {
  const repo = createEmailLogRepository(db);

  const deliver = async (email: WaitingEmail) => {
    if (email.isDemo || email.deletedAt) return repo.finish(email.id, { status: 'suppressed' });

    const message = await write(await contentOf(email), email.language);
    const sesMessageId = await sender.send({ to: email.to, ...message });

    return repo.finish(email.id, { status: 'sent', sesMessageId });
  };

  jobs.work<EmailJob>(EMAIL_QUEUE, async ({ data: { emailId }, isLastTry }) => {
    // Gone, or sent already by a try that couldn't say so.
    const email = await repo.findWaiting(emailId);
    if (!email) return;

    try {
      await deliver(email);
    } catch (error) {
      if (isLastTry) await repo.finish(emailId, { status: 'failed' });
      throw error;
    }
  });
}
