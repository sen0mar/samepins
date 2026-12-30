import type { Language } from '@samepins/shared';

export interface ForgotPasswordCardProps {
  language: Language;
  /** Turnstile's public key (docs/backend/auth.md "Turnstile"). */
  siteKey: string;
  signInPath: string;
}

export function ForgotPasswordCard(props: ForgotPasswordCardProps): null {
  throw new Error(`not implemented: ${Object.keys(props).join()}`);
}
