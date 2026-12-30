/** Length is what makes a password strong: no rules about symbols (docs/backend/auth.md "Passwords"). */
export const PASSWORD_LENGTH = { min: 12, max: 128 } as const;

/** How long the emailed link to choose a new password works. */
export const RESET_LINK_MINUTES = 60;

export const DISPLAY_NAME_MAX = 60;

/** The code that proves an email address is yours. */
export const VERIFICATION_CODE = {
  digits: 6,
  minutes: 10,
  attempts: 5,
  resendSeconds: 60,
} as const;

/** Both self-declared (docs/product/rules.md "18+ guides"). */
export const ACCOUNT_MIN_AGE = 15;

export const SELLER_MIN_AGE = 18;
