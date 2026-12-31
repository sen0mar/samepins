/** @jsxRuntime automatic */
import { loadResources, type Resources } from '@samepins/i18n';
import type { Language } from '@samepins/shared';
import { render, toPlainText } from 'react-email';
import { PasswordChanged } from './password-changed';
import { fill } from './fill';
import { PasswordReset } from './password-reset';
import { PurchaseReceipt, type Receipt } from './purchase-receipt';
import { SignUpAttempt } from './sign-up-attempt';
import { VerificationCode } from './verification-code';

/** Which email, and what is particular to it. */
export type EmailContent =
  | { template: 'verification-code'; code: string }
  | { template: 'sign-up-attempt' }
  | { template: 'password-reset'; link: string }
  | { template: 'password-changed' }
  | { template: 'purchase-receipt'; receipt: Receipt };

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** The email in one language, as a web page and as plain text. */
export async function renderEmail(
  content: EmailContent,
  language: Language,
): Promise<RenderedEmail> {
  const { emails } = await loadResources(language, ['emails']);
  const { subject, body } = compose(content, language, emails);
  const html = await render(body);

  return { subject, html, text: toPlainText(html) };
}

function compose(content: EmailContent, language: Language, texts: Resources['emails']) {
  switch (content.template) {
    case 'verification-code':
      return {
        subject: texts.verificationCode.subject,
        body: <VerificationCode code={content.code} language={language} texts={texts} />,
      };
    case 'sign-up-attempt':
      return {
        subject: texts.signUpAttempt.subject,
        body: <SignUpAttempt language={language} texts={texts} />,
      };
    case 'password-reset':
      return {
        subject: texts.passwordReset.subject,
        body: <PasswordReset link={content.link} language={language} texts={texts} />,
      };
    case 'password-changed':
      return {
        subject: texts.passwordChanged.subject,
        body: <PasswordChanged language={language} texts={texts} />,
      };
    case 'purchase-receipt':
      return {
        subject: fill(texts.purchaseReceipt.subject, { guide: content.receipt.guideTitle }),
        body: <PurchaseReceipt receipt={content.receipt} language={language} texts={texts} />,
      };
  }
}
