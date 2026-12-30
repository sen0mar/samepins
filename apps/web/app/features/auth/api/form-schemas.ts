import { signIn, signUp } from '@samepins/shared';
import type { z } from 'zod';

/** The same rules as the API's, minus what the page adds itself. */
export const signInSchema = signIn.body.pick({ email: true, password: true });

export const createAccountSchema = signUp.body.pick({ name: true, email: true, password: true });

export type SignInValues = z.infer<typeof signInSchema>;

export type CreateAccountValues = z.infer<typeof createAccountSchema>;
