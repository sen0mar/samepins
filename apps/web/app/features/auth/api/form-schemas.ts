import {
  changePassword,
  requestPasswordReset,
  resetPassword,
  signIn,
  signUp,
} from '@samepins/shared';
import { z } from 'zod';

/** The same rules as the API's, minus what the page adds itself. */
export const signInSchema = signIn.body.pick({ email: true, password: true });

export const forgotPasswordSchema = requestPasswordReset.body.pick({ email: true });

/** A new password is typed twice on the page only: the API gets it once. */
const passwordTwice = {
  password: resetPassword.body.shape.newPassword,
  confirmPassword: z.string(),
};

const areSame = (typed: { password: string; confirmPassword: string }) =>
  typed.password === typed.confirmPassword;

// Also when another field is wrong, so that every mistake shows at once.
const DIFFERENT = { path: ['confirmPassword'], when: () => true };

export const createAccountSchema = signUp.body
  .pick({ name: true, email: true })
  .extend(passwordTwice)
  .refine(areSame, DIFFERENT);

export const newPasswordSchema = z.object(passwordTwice).refine(areSame, DIFFERENT);

export const changePasswordSchema = changePassword.body
  .pick({ currentPassword: true })
  .extend(passwordTwice)
  .refine(areSame, DIFFERENT);

export type SignInValues = z.infer<typeof signInSchema>;

export type CreateAccountValues = z.infer<typeof createAccountSchema>;
