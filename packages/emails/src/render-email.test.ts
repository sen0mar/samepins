import { LANGUAGES } from '@samepins/shared';
import { describe, expect, it } from 'vitest';
import { renderEmail, type EmailContent } from './render-email';

const CODE: EmailContent = { template: 'verification-code', code: '482913' };
const ATTEMPT: EmailContent = { template: 'sign-up-attempt' };

describe('every email', () => {
  it.each(LANGUAGES.flatMap((language) => [CODE, ATTEMPT].map((email) => ({ language, email }))))(
    'is complete in $language: $email.template',
    async ({ language, email }) => {
      const { subject, html, text } = await renderEmail(email, language);

      expect(subject).toMatch(/\S/);
      expect(html).toContain(`lang="${language}"`);
      expect(text).toMatch(/\S/);
      expect(`${subject}${html}${text}`).not.toMatch(/\{\{|undefined/);
    },
  );

  it('loads nothing from elsewhere and has no link: nothing tells us who opened it', async () => {
    const { html } = await renderEmail(CODE, 'en');

    expect(html).not.toMatch(/<img|<link|url\(|href=/);
  });
});

describe('the verification code', () => {
  it('is in the web page and in the plain text, with how long it works', async () => {
    const { html, text } = await renderEmail(CODE, 'en');

    expect(html).toContain('482913');
    expect(text).toContain('482913');
    expect(text).toContain('10 minutes');
  });
});

describe('the sign-up attempt', () => {
  it('says that an account exists, and that nothing changed', async () => {
    const { subject, text } = await renderEmail(ATTEMPT, 'en');

    expect(subject).toBe('You already have a Samepins account');
    expect(text).toContain('your account hasn’t changed');
  });
});
