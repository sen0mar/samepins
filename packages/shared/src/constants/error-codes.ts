/**
 * Stable error codes sent in every problem response (docs/backend/overview.md "Errors").
 * The web app translates them; never rename one, only add.
 */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'GUIDE_GONE',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'WRONG_ORIGIN',
  'TOO_MANY_ATTEMPTS',
  'CAPTCHA_FAILED',
  'CONSENT_REQUIRED',
  'PASSWORD_COMPROMISED',
  'PASSWORD_CHECK_UNAVAILABLE',
  'INVALID_CREDENTIALS',
  'EMAIL_NOT_VERIFIED',
  'INVALID_CODE',
  'INVALID_RESET_LINK',
  'WRONG_PASSWORD',
  'UNAUTHENTICATED',
  'PROFILE_INCOMPLETE',
  'ACCOUNT_SUSPENDED',
  'BIRTH_DATE_SET',
  'AGE_REQUIRED',
  'BUSINESS_NOT_AVAILABLE',
  'AGREEMENT_CHANGED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
