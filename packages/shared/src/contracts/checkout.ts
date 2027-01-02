import { EU_COUNTRIES } from '../constants/countries';
import { GUIDE_CODE } from '../constants/guides';
import { DEFAULT_LANGUAGE } from '../constants/languages';
import { PURCHASE_STATUSES } from '../constants/purchases';
import { languageSchema } from '../schemas/language';
import { z } from '../zod';
import { defineContract } from './contract';
import { guideParams } from './guides';

/** Why someone can't buy a guide. The first one that applies. */
export const BUY_BLOCK_REASONS = [
  'own_guide',
  'owned',
  'seller_unavailable',
  'not_eu_location',
  'suspended',
  'sign_in',
  'demo_real_guide',
  'age_needed',
  'not_eu_residence',
  // Last: whoever only lacks this says it as they buy.
  'residence_missing',
] as const;

export type BuyBlockReason = (typeof BUY_BLOCK_REASONS)[number];

const guideViewerSchema = z
  .object({
    /** Bought already. */
    owned: z.boolean(),
    isOwnGuide: z.boolean(),
    canBuy: z.boolean(),
    blockReason: z.enum(BUY_BLOCK_REASONS).nullable(),
    /** What a buyer must agree to today, and its exact words. */
    waiverTextId: z.uuid(),
    waiverText: z.string(),
    /** Paid in Stripe's test mode: no real money moves. */
    isTest: z.boolean(),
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
  query: z.object({ locale: languageSchema.default(DEFAULT_LANGUAGE) }),
  response: guideViewerSchema,
});

export const startCheckout = defineContract({
  method: 'post',
  path: '/api/v1/checkout',
  auth: 'user',
  summary: 'Start paying for a guide',
  body: z.object({
    guideCode: z.string().regex(GUIDE_CODE.pattern),
    /** The exact words that were next to the box. */
    waiverTextId: z.uuid(),
    waiverAccepted: z.literal(true),
    /** Where the buyer lives, asked at their first purchase and kept. */
    residenceCountry: z.enum(EU_COUNTRIES).optional(),
    /** The language of Stripe's page, and of the page to come back to. */
    locale: languageSchema,
  }),
  /** Stripe's own page, where the buyer pays. */
  response: z.object({ checkoutUrl: z.url() }).meta({ id: 'Checkout' }),
});

export const getPurchase = defineContract({
  method: 'get',
  path: '/api/v1/purchases/:id',
  auth: 'user',
  summary: 'Whether your payment has arrived',
  params: z.object({ id: z.uuid() }),
  response: z
    .object({ id: z.uuid(), status: z.enum(PURCHASE_STATUSES) })
    .meta({ id: 'PurchaseState' }),
});
