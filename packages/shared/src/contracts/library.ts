import { z } from '../zod';
import { defineContract } from './contract';
import { guideFactsSchema, guideParams, guideStopSchema } from './guides';

const boughtGuideSchema = guideFactsSchema
  .pick({ code: true, slug: true, title: true, language: true, lengthDays: true, cover: true })
  .extend({
    sellerName: z.string(),
    boughtAt: z.iso.datetime(),
    /** Its public page is open. A buyer keeps a guide that isn't sold any more. */
    isOnSale: z.boolean(),
  });

export type BoughtGuide = z.infer<typeof boughtGuideSchema>;

export const getLibrary = defineContract({
  method: 'get',
  path: '/api/v1/library',
  auth: 'user',
  summary: 'The guides you bought, newest first',
  response: z.object({ guides: z.array(boughtGuideSchema) }).meta({ id: 'Library' }),
});

const guideDaySchema = z.object({
  number: z.number().int(),
  title: z.string().nullable(),
  notes: z.string().nullable(),
  stops: z.array(guideStopSchema),
});

export type GuideDay = z.infer<typeof guideDaySchema>;

/** Everything a buyer paid for. Only the library may answer with it. */
const fullGuideSchema = guideFactsSchema
  .extend({
    sellerName: z.string(),
    generalTips: z.string().nullable(),
    budgetTips: z.string().nullable(),
    days: z.array(guideDaySchema),
  })
  .meta({ id: 'FullGuide' });

export type FullGuide = z.infer<typeof fullGuideSchema>;

export const getLibraryGuide = defineContract({
  method: 'get',
  path: '/api/v1/library/guides/:code',
  auth: 'user',
  summary: 'A guide you bought, in full, as it was when you bought it',
  params: guideParams,
  response: fullGuideSchema,
});
