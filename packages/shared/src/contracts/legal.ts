import { DEFAULT_LANGUAGE } from '../constants/languages';
import { LEGAL_TEXT_KINDS } from '../constants/legal-texts';
import { languageSchema } from '../schemas/language';
import { z } from '../zod';
import { defineContract } from './contract';

const legalTextSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(LEGAL_TEXT_KINDS),
    version: z.number().int(),
    locale: languageSchema,
    body: z.string(),
    publishedAt: z.iso.datetime(),
  })
  .meta({ id: 'LegalText' });

export type LegalText = z.infer<typeof legalTextSchema>;

export const getLegalText = defineContract({
  method: 'get',
  path: '/api/v1/public/legal/:kind',
  auth: 'public',
  summary: 'The current version of a legal text',
  params: z.object({ kind: z.enum(LEGAL_TEXT_KINDS) }),
  query: z.object({ locale: languageSchema.default(DEFAULT_LANGUAGE) }),
  response: legalTextSchema,
});
