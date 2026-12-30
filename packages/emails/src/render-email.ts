import type { Language } from '@samepins/shared';

/** Which email, and what is particular to it. */
export type EmailContent =
  { template: 'verification-code'; code: string } | { template: 'sign-up-attempt' };

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export const renderEmail: (
  content: EmailContent,
  language: Language,
) => Promise<RenderedEmail> = () => Promise.reject(new Error('not built yet'));
