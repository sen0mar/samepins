import { DISPLAY_NAME_MAX, PASSWORD_LENGTH, VERIFICATION_CODE } from '../constants/accounts';
import { z } from '../zod';

/** Stored in lower case, so one address is one account. */
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const displayNameSchema = z.string().trim().min(1).max(DISPLAY_NAME_MAX);

/** A password someone chooses. Never trimmed: a space counts like any other character. */
export const newPasswordSchema = z.string().min(PASSWORD_LENGTH.min).max(PASSWORD_LENGTH.max);

/** A password someone types to prove who they are. Too short is simply wrong. */
export const typedPasswordSchema = z.string().min(1).max(PASSWORD_LENGTH.max);

export const verificationCodeSchema = z
  .string()
  .regex(new RegExp(`^\\d{${String(VERIFICATION_CODE.digits)}}$`));

/** What an emailed reset link carries after its `#`. The API knows whether it is a real one. */
export const resetTokenSchema = z.string().min(1).max(200);

/** What Cloudflare Turnstile gives the page, to show that a person is there. Works once. */
export const captchaTokenSchema = z.string().min(1).max(2048);
