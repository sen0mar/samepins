import { z } from 'zod';
import { CURRENCIES } from '../constants/currencies';
import { GUIDE_CODE, STOP_CATEGORIES, TRAVEL_STYLES } from '../constants/guides';
import { SELLER_TYPES } from '../constants/sellers';
import { defineContract } from './contract';

export const guideParams = z.object({ code: z.string().regex(GUIDE_CODE.pattern) });

const locationSchema = z.object({ latitude: z.number(), longitude: z.number() });

/** A photo, and the signed links that open it for a while (docs/backend/overview.md "Photo access"). */
const guidePhotoSchema = z.object({
  thumbUrl: z.url(),
  screenUrl: z.url(),
  width: z.number().int(),
  height: z.number().int(),
  /** A tiny blurred copy, as a `data:` address. */
  blurData: z.string().nullable(),
});

export type GuidePhoto = z.infer<typeof guidePhotoSchema>;

/** A price as it was paid, and about how much that is in euros. */
const moneySchema = z.object({
  amountMinor: z.number().int(),
  currency: z.enum(CURRENCIES),
  eurCents: z.number().int().nullable(),
});

export type Money = z.infer<typeof moneySchema>;

/** A stop in full: a free one, or any stop for a buyer. */
export const guideStopSchema = z.object({
  /** Its number on the map and in the list, from 1 on. */
  number: z.number().int(),
  name: z.string(),
  notes: z.string().nullable(),
  category: z.enum(STOP_CATEGORIES),
  city: z.string(),
  location: locationSchema,
  price: moneySchema.nullable(),
  photos: z.array(guidePhotoSchema),
});

export type GuideStop = z.infer<typeof guideStopSchema>;

/**
 * All that people who haven't bought the guide learn about its other stops (docs/product/rules.md
 * "Preview"): how many there are per day and city. Never add a name, a note, a price or a pin.
 */
const hiddenStopsSchema = z.object({
  city: z.string(),
  count: z.number().int(),
  /** Somewhere around here, about 5 km. */
  area: locationSchema,
  blurredPhotos: z.array(z.object({ blurData: z.string().nullable(), blurUrl: z.url() })),
});

export type HiddenStops = z.infer<typeof hiddenStopsSchema>;

const previewDaySchema = z.object({
  number: z.number().int(),
  stops: z.array(guideStopSchema),
  hidden: z.array(hiddenStopsSchema),
});

export type PreviewDay = z.infer<typeof previewDaySchema>;

/** The facts of a trip, which everyone sees and a buyer keeps. */
export const guideFactsSchema = z.object({
  code: z.string(),
  /** The readable end of its address. */
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  /** Of the guide's own texts, e.g. `en`. */
  language: z.string(),
  countries: z.array(z.string()),
  travelMonth: z.number().int(),
  travelYear: z.number().int(),
  lengthDays: z.number().int(),
  /** Per person, flights not included. */
  budget: moneySchema,
  cover: guidePhotoSchema.nullable(),
});

export type GuideFacts = z.infer<typeof guideFactsSchema>;

const guidePreviewSchema = guideFactsSchema
  .extend({
    priceCents: z.number().int(),
    isAdult: z.boolean(),
    styles: z.array(z.enum(TRAVEL_STYLES)),
    hasBudgetTips: z.boolean(),
    /** The cover for link previews on other sites. */
    shareImageUrl: z.url().nullable(),
    seller: z.object({
      handle: z.string(),
      displayName: z.string(),
      /** What EU law makes us tell buyers. */
      sellerType: z.enum(SELLER_TYPES),
    }),
    stopCount: z.number().int(),
    days: z.array(previewDaySchema),
  })
  .meta({ id: 'GuidePreview' });

export type GuidePreview = z.infer<typeof guidePreviewSchema>;

export const getGuidePreview = defineContract({
  method: 'get',
  path: '/api/v1/public/guides/:code',
  auth: 'public',
  summary: 'What everyone can see of a guide',
  params: guideParams,
  response: guidePreviewSchema,
});
