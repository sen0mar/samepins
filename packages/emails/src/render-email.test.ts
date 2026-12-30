import { LANGUAGES } from '@samepins/shared';
import { describe, expect, it } from 'vitest';
import { renderEmail, type EmailContent } from './render-email';

const CODE: EmailContent = { template: 'verification-code', code: '482913' };
const ATTEMPT: EmailContent = { template: 'sign-up-attempt' };
const LINK = 'https://samepins.com/es/reset-password#token=abc123';
const RESET: EmailContent = { template: 'password-reset', link: LINK };
const CHANGED: EmailContent = { template: 'password-changed' };
const EVERY = [CODE, ATTEMPT, RESET, CHANGED];

describe('every email', () => {
  it.each(LANGUAGES.flatMap((language) => EVERY.map((email) => ({ language, email }))))(
    'is complete in $language: $email.template',
    async ({ language, email }) => {
      const { subject, html, text } = await renderEmail(email, language);

      expect(subject).toMatch(/\S/);
      expect(html).toContain(`lang="${language}"`);
      expect(text).toMatch(/\S/);
      expect(`${subject}${html}${text}`).not.toMatch(/\{\{|undefined/);
    },
  );

  it.each(EVERY)(
    'loads nothing from elsewhere, so it can’t tell who opened it: $template',
    async (email) => {
      const { html } = await renderEmail(email, 'en');

      expect(html).not.toMatch(/<img|<link|url\(/);
    },
  );

  it.each([CODE, ATTEMPT, CHANGED])('has no link: $template', async (email) => {
    const { html } = await renderEmail(email, 'en');

    expect(html).not.toContain('href=');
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

describe('the password reset', () => {
  it('has only our link, in the web page and in the plain text, and says how long it works', async () => {
    const { html, text } = await renderEmail(RESET, 'en');

    expect(html.match(/href="[^"]*"/g)).toEqual([`href="${LINK}"`]);
    expect(text).toContain(LINK);
    expect(text).toContain('works once, for 60 minutes');
  });
});

describe('the changed password', () => {
  it('says what to do if it was somebody else', async () => {
    const { text } = await renderEmail(CHANGED, 'en');

    expect(text).toContain('It wasn’t you?');
    expect(text).toContain('Forgot password?');
  });
});
