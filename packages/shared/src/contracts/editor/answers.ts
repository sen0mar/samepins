import { GUIDE_STATUSES, STOP_CATEGORIES, TRAVEL_STYLES } from '../../constants/guides';
import { countrySchema } from '../../schemas/country';
import { locationSchema } from '../../schemas/location';
import { z } from '../../zod';
import { moneySchema } from '../guides';

// What a guide looks like while its seller works on it.

const editorPhotoSchema = z.object({
  id: z.uuid(),
  thumbUrl: z.url(),
  width: z.number().int(),
  height: z.number().int(),
  blurData: z.string().nullable(),
});

export type EditorPhoto = z.infer<typeof editorPhotoSchema>;

export const editorStopSchema = z
  .object({
    id: z.uuid(),
    dayId: z.uuid(),
    name: z.string(),
    notes: z.string().nullable(),
    category: z.enum(STOP_CATEGORIES),
    location: locationSchema,
    city: z.string(),
    country: countrySchema,
    placeRef: z.string().nullable(),
    price: moneySchema.nullable(),
    isAdult: z.boolean(),
    /** From 1 on, for the stops everyone can see in full before buying. */
    previewPosition: z.number().int().nullable(),
    photos: z.array(editorPhotoSchema),
  })
  .meta({ id: 'EditorStop' });

export type EditorStop = z.infer<typeof editorStopSchema>;

export const editorDaySchema = z
  .object({ id: z.uuid(), title: z.string().nullable(), notes: z.string().nullable() })
  .meta({ id: 'EditorDay' });

export type EditorDay = z.infer<typeof editorDaySchema>;

/** Everything about the trip but its days. What nobody has filled in yet is null. */
export const draftFactsSchema = z
  .object({
    id: z.uuid(),
    code: z.string(),
    status: z.enum(GUIDE_STATUSES),
    /** False for the live version, which can't change: `POST /guides/:id/draft` starts one that can. */
    isEditable: z.boolean(),
    /** Of the guide's own texts, e.g. `en`. */
    language: z.string(),
    priceCents: z.number().int().nullable(),

    title: z.string().nullable(),
    summary: z.string().nullable(),
    generalTips: z.string().nullable(),
    budgetTips: z.string().nullable(),
    countries: z.array(countrySchema),
    travelMonth: z.number().int().nullable(),
    travelYear: z.number().int().nullable(),
    styles: z.array(z.enum(TRAVEL_STYLES)),
    /** Per person, flights not included. */
    budget: moneySchema.nullable(),
    cover: editorPhotoSchema.nullable(),
  })
  .meta({ id: 'DraftFacts' });

export type DraftFacts = z.infer<typeof draftFactsSchema>;

/** Only for its own seller. Days and stops are in the order of the trip. */
export const guideDraftSchema = draftFactsSchema
  .extend({ days: z.array(editorDaySchema.extend({ stops: z.array(editorStopSchema) })) })
  .meta({ id: 'GuideDraft' });

export type GuideDraft = z.infer<typeof guideDraftSchema>;

export const guideSummarySchema = draftFactsSchema
  .pick({ id: true, code: true, status: true, priceCents: true, title: true, cover: true })
  .extend({
    /** There are changes that aren't on sale. */
    hasDraft: z.boolean(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'GuideSummary' });

export type GuideSummary = z.infer<typeof guideSummarySchema>;
