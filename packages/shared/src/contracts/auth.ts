import { z } from 'zod';
import { languageSchema } from '../constants/languages';
import {
  captchaTokenSchema,
  displayNameSchema,
  emailSchema,
  newPasswordSchema,
  resetTokenSchema,
  typedPasswordSchema,
  verificationCodeSchema,
} from '../schemas/accounts';
import { defineContract } from './contract';

/** Nothing to tell: what matters is the cookie, or an email on its way. */
const doneSchema = z.object({ status: z.literal('ok') }).meta({ id: 'Done' });

/** "I'm 15 or older and accept the Terms", kept in a signed cookie until the account exists. */
export const giveSignUpConsent = defineContract({
  method: 'post',
  path: '/api/v1/auth/signup-consent',
  auth: 'public',
  summary: 'Accept the Terms and confirm being 15 or older, before signing up',
  body: z.object({
    termsTextId: z.uuid(),
    ageConfirmed: z.literal(true),
    locale: languageSchema,
  }),
  response: doneSchema,
});

export const signUp = defineContract({
  method: 'post',
  path: '/api/auth/sign-up/email',
  auth: 'public',
  summary: 'Create an account: the same answer whether or not the email has one',
  body: z.object({
    name: displayNameSchema,
    email: emailSchema,
    password: newPasswordSchema,
    captchaToken: captchaTokenSchema,
  }),
  response: doneSchema,
});

export const sendVerificationCode = defineContract({
  method: 'post',
  path: '/api/auth/email-otp/send-verification-otp',
  auth: 'public',
  summary: 'Email a new code: the same answer whether or not the email has an account',
  body: z.object({ email: emailSchema, captchaToken: captchaTokenSchema }),
  response: doneSchema,
});

export const verifyEmail = defineContract({
  method: 'post',
  path: '/api/auth/email-otp/verify-email',
  auth: 'public',
  summary: 'Confirm the email with its code and the password of the account, and sign in',
  body: z.object({
    email: emailSchema,
    password: typedPasswordSchema,
    code: verificationCodeSchema,
  }),
  response: doneSchema,
});

export const signIn = defineContract({
  method: 'post',
  path: '/api/auth/sign-in/email',
  auth: 'public',
  summary: 'Sign in with email and password',
  body: z.object({
    email: emailSchema,
    password: typedPasswordSchema,
    captchaToken: captchaTokenSchema,
  }),
  response: doneSchema,
});

export const signOut = defineContract({
  method: 'post',
  path: '/api/auth/sign-out',
  auth: 'public',
  summary: 'End the session, if there is one',
  response: doneSchema,
});

export const requestPasswordReset = defineContract({
  method: 'post',
  path: '/api/auth/request-password-reset',
  auth: 'public',
  summary:
    'Email a link to choose a new password: the same answer whether or not there is an account',
  body: z.object({ email: emailSchema, captchaToken: captchaTokenSchema }),
  response: doneSchema,
});

export const resetPassword = defineContract({
  method: 'post',
  path: '/api/auth/reset-password',
  auth: 'public',
  summary: 'Choose a new password with the emailed link, and end every session',
  body: z.object({ token: resetTokenSchema, newPassword: newPasswordSchema }),
  response: doneSchema,
});

export const changePassword = defineContract({
  method: 'post',
  path: '/api/auth/change-password',
  auth: 'user',
  summary: 'Choose a new password with the current one, and end every other session',
  body: z.object({ currentPassword: typedPasswordSchema, newPassword: newPasswordSchema }),
  response: doneSchema,
});

export const getSignInMethods = defineContract({
  method: 'get',
  path: '/api/v1/me/sign-in-methods',
  auth: 'user',
  summary: 'The ways the signed-in person can sign in',
  response: z.object({ password: z.boolean(), google: z.boolean() }).meta({ id: 'SignInMethods' }),
});

export type SignInMethods = z.infer<typeof getSignInMethods.response>;
