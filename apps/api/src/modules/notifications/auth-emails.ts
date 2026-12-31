import { AUTH_EMAIL_QUEUE } from '@samepins/db';
import type { EmailContent } from '@samepins/emails';
import type { Language } from '@samepins/shared';
import type { EmailSender } from '../../integrations/email';
import type { JobQueue } from './job-queue';
import { write } from './write-email';

/** An email about signing in. It skips `email_log`: it proves nothing later, and can hold a code. */
export interface AuthEmail {
  to: string;
  language: Language;
  content: EmailContent;
}

export interface AuthEmailsDeps {
  jobs: JobQueue;
  sender: EmailSender;
}

/** Puts an email in the queue; one of the pods sends it a moment later. */
export function createAuthEmails({
  jobs,
  sender,
}: AuthEmailsDeps): (email: AuthEmail) => Promise<void> {
  jobs.work<AuthEmail>(AUTH_EMAIL_QUEUE, async ({ data: { to, language, content } }) => {
    await sender.send({ to, ...(await write(content, language)) });
  });

  return (email) => jobs.send(AUTH_EMAIL_QUEUE, email);
}
