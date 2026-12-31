import { z } from 'zod';
import { CURRENCIES } from '../constants/currencies';
import { GUIDE_CODE, STOP_CATEGORIES, TRAVEL_STYLES } from '../constants/guides';
import { SELLER_TYPES } from '../constants/sellers';
import { defineContract } from './contract';

const guideParams = z.object({ code: z.string().regex(GUIDE_CODE.pattern) });

const locationSchema = z.object({ latitude: z.number(), longitude: z.number() });

/** A photo everyone may see. Its links work for one to two weeks. */
const publicPhotoSchema = z.object({
  thumbUrl: z.url(),
  screenUrl: z.url(),
  width: z.number().int(),
  height: z.number().int(),
  /** A tiny blurred copy, as a `data:` address. */
  blurData: z.string().nullable(),
});

export type PublicPhoto = z.infer<typeof publicPhotoSchema>;

/** A price as it was paid, and about how much that is in euros. */
const moneySchema = z.object({
  amountMinor: z.number().int(),
  currency: z.enum(CURRENCIES),
  eurCents: z.number().int().nullable(),
});

export type Money = z.infer<typeof moneySchema>;

const previewStopSchema = z.object({
  /** Its number on the map and in the list: 1 to 5. */
  number: z.number().int(),
  name: z.string(),
  notes: z.string().nullable(),
  category: z.enum(STOP_CATEGORIES),
  city: z.string(),
  location: locationSchema,
  price: moneySchema.nullable(),
  photos: z.array(publicPhotoSchema),
});

export type PreviewStop = z.infer<typeof previewStopSchema>;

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
  stops: z.array(previewStopSchema),
  hidden: z.array(hiddenStopsSchema),
});

export type PreviewDay = z.infer<typeof previewDaySchema>;

const guidePreviewSchema = z
  .object({
    code: z.string(),
    /** The readable end of its address. */
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    /** Of the guide's own texts, e.g. `en`. */
    language: z.string(),
    priceCents: z.number().int(),
    isAdult: z.boolean(),
    countries: z.array(z.string()),
    travelMonth: z.number().int(),
    travelYear: z.number().int(),
    lengthDays: z.number().int(),
    styles: z.array(z.enum(TRAVEL_STYLES)),
    /** Per person, flights not included. */
    budget: moneySchema,
    hasBudgetTips: z.boolean(),
    cover: publicPhotoSchema.nullable(),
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

/** Why someone can't buy a guide. The first one that applies. */
export const BUY_BLOCK_REASONS = [
  'seller_unavailable',
  'not_eu_location',
  'suspended',
  'sign_in',
  'own_guide',
  'demo_real_guide',
  'not_eu_residence',
  'residence_missing',
  'age_needed',
] as const;

export type BuyBlockReason = (typeof BUY_BLOCK_REASONS)[number];

const guideViewerSchema = z
  .object({
    isOwnGuide: z.boolean(),
    canBuy: z.boolean(),
    blockReason: z.enum(BUY_BLOCK_REASONS).nullable(),
  })
  .meta({ id: 'GuideViewer' });

export type GuideViewer = z.infer<typeof guideViewerSchema>;

/** Kept apart from the guide, because the page itself is the same for everyone. */
export const getGuideViewer = defineContract({
  method: 'get',
  path: '/api/v1/guides/:code/viewer',
  auth: 'optional',
  summary: 'Whether you can buy a guide, and if not why',
  params: guideParams,
  response: guideViewerSchema,
});
