import { z } from 'zod';

// The outline only: what each request holds, without its rules.
export const signUp = {
  body: z.object({
    name: z.string(),
    email: z.string(),
    password: z.string(),
    captchaToken: z.string(),
  }),
};

export const signIn = {
  body: z.object({ email: z.string(), password: z.string(), captchaToken: z.string() }),
};

export const verifyEmail = {
  body: z.object({ email: z.string(), password: z.string(), code: z.string() }),
};
