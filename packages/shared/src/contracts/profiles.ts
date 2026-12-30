import { z } from 'zod';
import { languageSchema } from '../constants/languages';
import { USER_ROLES } from '../constants/people';
import { defineContract } from './contract';

/** The signed-in person, as they see themselves. */
export const meSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    handle: z.string(),
    displayName: z.string(),
    locale: languageSchema,
    role: z.enum(USER_ROLES),
    isDemo: z.boolean(),
  })
  .meta({ id: 'Me' });

export type Me = z.infer<typeof meSchema>;

export const getMe = defineContract({
  method: 'get',
  path: '/api/v1/me',
  auth: 'user',
  summary: 'Who is signed in',
  response: meSchema,
});
