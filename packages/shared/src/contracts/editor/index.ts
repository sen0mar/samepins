import { GUIDE_LIMITS, GUIDE_PRICE_CENTS } from '../../constants/guides';
import { doneSchema } from '../../schemas/done';
import { uniqueListSchema } from '../../schemas/text';
import { z } from '../../zod';
import { defineContract } from '../contract';
import {
  draftFactsSchema,
  editorDaySchema,
  editorStopSchema,
  guideDraftSchema,
  guideSummarySchema,
} from './answers';
import {
  dayInputSchema,
  factsPatchSchema,
  stopInputSchema,
  stopPatchSchema,
  titleSchema,
} from './inputs';

export type {
  DraftFacts,
  EditorDay,
  EditorPhoto,
  EditorStop,
  GuideDraft,
  GuideSummary,
} from './answers';
export type { DayInput, FactsPatch, StopInput, StopPatch } from './inputs';

const guideParams = z.object({ id: z.uuid() });
const dayParams = guideParams.extend({ dayId: z.uuid() });
const stopParams = dayParams.extend({ stopId: z.uuid() });

export const listOwnGuides = defineContract({
  method: 'get',
  path: '/api/v1/me/guides',
  auth: 'user',
  summary: 'The guides you made, drafts too, the last changed first',
  response: z.object({ guides: z.array(guideSummarySchema) }).meta({ id: 'OwnGuides' }),
});

export const createGuide = defineContract({
  method: 'post',
  path: '/api/v1/guides',
  auth: 'user',
  summary: 'Start a guide, as a draft',
  body: z.object({ title: titleSchema.optional() }),
  response: guideDraftSchema,
});

export const getGuideEditor = defineContract({
  method: 'get',
  path: '/api/v1/guides/:id/editor',
  auth: 'user',
  summary: 'Your guide as you left it: its draft, or the live version if it has none',
  params: guideParams,
  response: guideDraftSchema,
});

export const startDraft = defineContract({
  method: 'post',
  path: '/api/v1/guides/:id/draft',
  auth: 'user',
  summary: 'Start changing a live guide, on a copy; gives the draft there is, if there is one',
  params: guideParams,
  response: guideDraftSchema,
});

export const discardDraft = defineContract({
  method: 'delete',
  path: '/api/v1/guides/:id/draft',
  auth: 'user',
  summary: 'Throw the draft away; a guide that was never published goes with it',
  params: guideParams,
  response: doneSchema,
});

export const changeDraft = defineContract({
  method: 'patch',
  path: '/api/v1/guides/:id/draft',
  auth: 'user',
  summary: 'Change facts of the trip',
  params: guideParams,
  body: factsPatchSchema,
  response: draftFactsSchema,
});

export const setGuidePrice = defineContract({
  method: 'put',
  path: '/api/v1/guides/:id/price',
  auth: 'user',
  summary: 'Set the price, for new buyers',
  params: guideParams,
  body: z.object({
    priceCents: z
      .number()
      .int()
      .min(GUIDE_PRICE_CENTS.min)
      .max(GUIDE_PRICE_CENTS.max)
      .multipleOf(GUIDE_PRICE_CENTS.step),
  }),
  response: doneSchema,
});

export const addDay = defineContract({
  method: 'post',
  path: '/api/v1/guides/:id/draft/days',
  auth: 'user',
  summary: 'Add a day at the end of the trip',
  params: guideParams,
  body: dayInputSchema,
  response: editorDaySchema,
});

export const orderDays = defineContract({
  method: 'put',
  path: '/api/v1/guides/:id/draft/days/order',
  auth: 'user',
  summary: 'Put the days in another order',
  params: guideParams,
  /** Every day of the draft, once. */
  body: z.object({ dayIds: uniqueListSchema(z.uuid(), GUIDE_LIMITS.days) }),
  response: doneSchema,
});

export const changeDay = defineContract({
  method: 'patch',
  path: '/api/v1/guides/:id/draft/days/:dayId',
  auth: 'user',
  summary: 'Change the title or the notes of a day',
  params: dayParams,
  body: dayInputSchema,
  response: editorDaySchema,
});

export const deleteDay = defineContract({
  method: 'delete',
  path: '/api/v1/guides/:id/draft/days/:dayId',
  auth: 'user',
  summary: 'Delete a day and its stops',
  params: dayParams,
  response: doneSchema,
});

export const addStop = defineContract({
  method: 'post',
  path: '/api/v1/guides/:id/draft/days/:dayId/stops',
  auth: 'user',
  summary: 'Add a stop, with its pin, at the end of a day',
  params: dayParams,
  body: stopInputSchema,
  response: editorStopSchema,
});

export const changeStop = defineContract({
  method: 'patch',
  path: '/api/v1/guides/:id/draft/days/:dayId/stops/:stopId',
  auth: 'user',
  summary: 'Change a stop, or move it',
  params: stopParams,
  body: stopPatchSchema,
  response: editorStopSchema,
});

export const deleteStop = defineContract({
  method: 'delete',
  path: '/api/v1/guides/:id/draft/days/:dayId/stops/:stopId',
  auth: 'user',
  summary: 'Delete a stop',
  params: stopParams,
  response: doneSchema,
});

export const setStopPhotos = defineContract({
  method: 'put',
  path: '/api/v1/guides/:id/draft/stops/:stopId/photos',
  auth: 'user',
  summary: 'Say which photos a stop has, in their order',
  params: guideParams.extend({ stopId: z.uuid() }),
  body: z.object({ photoIds: uniqueListSchema(z.uuid(), GUIDE_LIMITS.photosPerStop) }),
  response: editorStopSchema,
});

export const setPreviewStops = defineContract({
  method: 'put',
  path: '/api/v1/guides/:id/draft/preview-stops',
  auth: 'user',
  summary: 'Say which stops everyone can see before buying',
  params: guideParams,
  /** None is fine in a draft. Publishing asks for one at least. */
  body: z.object({ stopIds: uniqueListSchema(z.uuid(), GUIDE_LIMITS.previewStops) }),
  response: doneSchema,
});
