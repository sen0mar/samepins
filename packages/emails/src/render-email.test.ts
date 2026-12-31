import { LANGUAGES, OPERATOR, type Language } from '@samepins/shared';
import { describe, expect, it } from 'vitest';
import type { Receipt } from './purchase-receipt';
import { renderEmail, type EmailContent } from './render-email';

const CODE: EmailContent = { template: 'verification-code', code: '482913' };
const ATTEMPT: EmailContent = { template: 'sign-up-attempt' };
const LINK = 'https://samepins.com/es/reset-password#token=abc123';
const RESET: EmailContent = { template: 'password-reset', link: LINK };
const CHANGED: EmailContent = { template: 'password-changed' };
const GUIDE_LINK = 'https://samepins.com/es/g/SampLeLsbn';
const RECEIPT: Receipt = {
  number: '019a0000-0000-7000-8000-00000000000a',
  guideTitle: 'Lisbon for $& two',
  guideLink: GUIDE_LINK,
  sellerName: 'Ana Pérez',
  priceCents: 800,
  vatCents: 0,
  vatRateBp: 0,
  isVatExempt: true,
  paidAt: '2026-12-31T23:30:00.000Z',
  consentAt: '2026-12-31T22:30:00.000Z',
  waiver: { text: 'Acepto perder mi derecho de desistimiento.', language: 'es' },
  isTest: false,
};
const BOUGHT: EmailContent = { template: 'purchase-receipt', receipt: RECEIPT };
const EVERY = [CODE, ATTEMPT, RESET, CHANGED, BOUGHT];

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

describe('the receipt', () => {
  const receiptWith = async (change: Partial<Receipt>, language: Language = 'en') =>
    renderEmail({ template: 'purchase-receipt', receipt: { ...RECEIPT, ...change } }, language);

  it('says what was bought, from whom, when and for how much', async () => {
    const { subject, text } = await receiptWith({});

    expect(subject).toBe('Your receipt: Lisbon for $& two');
    expect(text).toContain('Ana Pérez');
    expect(text).toContain('€8.00');
    // Paris time: there it is the next day already.
    expect(text).toContain('January 1, 2027');
    expect(text).toContain(RECEIPT.number);
  });

  it('says who runs Samepins, and that it sells for the seller', async () => {
    const { text } = await receiptWith({});

    expect(text).toContain('on behalf of Ana Pérez');
    expect(text).toContain(OPERATOR.name);
    expect(text).toContain(OPERATOR.email);
  });

  it('says why there is no VAT, or how much there is', async () => {
    const exempt = await receiptWith({}, 'fr');
    const taxed = await receiptWith({ isVatExempt: false, vatRateBp: 2550, vatCents: 163 });

    expect(exempt.text).toContain('TVA non applicable, art. 293 B du CGI');
    expect(taxed.text).toContain('€1.63 (25.5%)');
    expect(taxed.text).not.toContain('293 B');
  });

  it('confirms that the right of withdrawal is gone, and what stays', async () => {
    const { text } = await receiptWith({});

    expect(text).toContain('On December 31, 2026 you agreed to this:');
    expect(text).toContain(RECEIPT.waiver.text);
    expect(text).toContain('legal rights if the guide isn’t as described');
  });

  it('only links to the guide', async () => {
    const { html } = await receiptWith({});

    expect(html.match(/href="[^"]*"/g)).toEqual([`href="${GUIDE_LINK}"`]);
  });

  it('says so when no real money moved', async () => {
    expect((await receiptWith({ isTest: true })).text).toContain('Test purchase: no real money');
    expect((await receiptWith({})).text).not.toContain('Test purchase');
  });
});
