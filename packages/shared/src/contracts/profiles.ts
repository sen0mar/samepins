import { z } from 'zod';
import { languageSchema } from '../constants/languages';
import { USER_ROLES } from '../constants/people';
import { defineContract } from './contract';

/** The signed-in person, as they see themselves. */
const meSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    handle: z.string(),
    displayName: z.string(),
    locale: languageSchema,
    role: z.enum(USER_ROLES),
    isDemo: z.boolean(),
    /** 18 or older, by the birth date they gave; null until they give one. */
    isAdult: z.boolean().nullable(),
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

export const setBirthDate = defineContract({
  method: 'put',
  path: '/api/v1/me/birth-date',
  auth: 'user',
  summary: 'Give your birth date, once',
  body: z.object({ birthDate: z.iso.date() }),
  response: meSchema,
});
