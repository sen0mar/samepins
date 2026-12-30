import type { Language } from '@samepins/shared';

export interface PasswordSectionProps {
  email: string;
  language: Language;
  /** Turnstile's public key (docs/backend/auth.md "Turnstile"). */
  siteKey: string;
}

export function PasswordSection(props: PasswordSectionProps): null {
  throw new Error(`not implemented: ${Object.keys(props).join()}`);
}
