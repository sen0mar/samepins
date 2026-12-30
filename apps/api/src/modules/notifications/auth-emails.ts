import { AUTH_EMAIL_QUEUE, queueSettings } from '@samepins/db';
import type { EmailContent } from '@samepins/emails';
import type { Language } from '@samepins/shared';
import { PgBoss } from 'pg-boss';
import type { Logger } from 'pino';
import type { EmailSender } from '../../integrations/email';

/** An email about signing in. It skips `email_log`: it proves nothing later, and can hold a code. */
export interface AuthEmail {
  to: string;
  language: Language;
  content: EmailContent;
}

export interface AuthEmails {
  /** Keeps trying while the database is down. Resolves once emails can leave. */
  start: () => Promise<void>;
  /** Puts it in the queue; one of the pods sends it a moment later, with 3 more tries if needed. */
  send: (email: AuthEmail) => Promise<void>;
  /** Finishes the email being sent, then closes the connections. */
  stop: () => Promise<void>;
}

export interface AuthEmailsDeps {
  databaseUrl: string;
  sender: EmailSender;
  logger: Logger;
}

export function createAuthEmails({ databaseUrl, sender, logger }: AuthEmailsDeps): AuthEmails {
  const boss = new PgBoss(queueSettings(databaseUrl));
  boss.on('error', (error) => {
    logger.error({ err: error }, 'the job queue has a problem');
  });
  boss.on('warning', ({ message }) => {
    logger.warn({ reason: message }, 'the job queue has a warning');
  });

  let started: Promise<unknown> = Promise.resolve();
  let isStopping = false;

  const deliver = async ({ to, language, content }: AuthEmail) => {
    // Loaded with the first email only: it takes about 14 MB, and most pods never send one.
    const { renderEmail } = await import('@samepins/emails');

    await sender.send({ to, ...(await renderEmail(content, language)) });
  };

  const work = () =>
    boss.work<AuthEmail>(AUTH_EMAIL_QUEUE, async ([job]) => {
      if (!job) return;

      try {
        await deliver(job.data);
      } catch (error) {
        logger.error({ err: error, jobId: job.id }, 'an email could not be sent');
        throw error;
      }
    });

  return {
    start: async () => {
      started = boss.start({ attempts: Number.MAX_SAFE_INTEGER });

      try {
        await started;
        await work();
      } catch (error) {
        // Stopping ends the tries, which is no problem. Anything else can't get better by itself.
        if (!isStopping) throw error;
      }
    },

    send: async (email) => {
      await started;
      await boss.send(AUTH_EMAIL_QUEUE, email);
    },

    stop: () => {
      isStopping = true;

      return boss.stop({ graceful: true, timeout: 5000 });
    },
  };
}
