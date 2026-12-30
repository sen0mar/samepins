import { signIn, signUp } from '@samepins/shared';
import { z } from 'zod';

/** The same rules as the API's, minus what the page adds itself. */
export const signInSchema = signIn.body.pick({ email: true, password: true });

/** The password is typed twice on the page only: the API gets it once. */
export const createAccountSchema = signUp.body
  .pick({ name: true, email: true, password: true })
  .extend({ confirmPassword: z.string() })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ['confirmPassword'],
    // Also when another field is wrong, so that every mistake shows at once.
    when: () => true,
  });

export type SignInValues = z.infer<typeof signInSchema>;

export type CreateAccountValues = z.infer<typeof createAccountSchema>;
