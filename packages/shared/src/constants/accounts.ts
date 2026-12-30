/** Length is what makes a password strong: no rules about symbols (docs/backend/auth.md "Passwords"). */
export const PASSWORD_LENGTH = { min: 12, max: 128 } as const;

export const DISPLAY_NAME_MAX = 60;

/** The code that proves an email address is yours. */
export const VERIFICATION_CODE = {
  digits: 6,
  minutes: 10,
  attempts: 5,
  resendSeconds: 60,
} as const;
