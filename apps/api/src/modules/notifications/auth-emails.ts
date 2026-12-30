import type { EmailContent } from '@samepins/emails';
import type { Language } from '@samepins/shared';
import type { Logger } from 'pino';
import type { EmailSender } from '../../integrations/email';

/** An email about signing in. It skips `email_log`: it proves nothing later, and can hold a code. */
export interface AuthEmail {
  to: string;
  language: Language;
  content: EmailContent;
}

export interface AuthEmails {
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

export const createAuthEmails: (deps: AuthEmailsDeps) => AuthEmails = () => {
  const notBuilt = () => Promise.resolve();

  return { start: notBuilt, send: notBuilt, stop: notBuilt };
};
