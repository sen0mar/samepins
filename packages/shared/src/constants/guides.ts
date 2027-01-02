/**
 * Where a guide is in its life (docs/database/tables-guides.md "guides"). `removed`: off sale, its
 * buyers keep it. `taken_down`: illegal, gone for everyone.
 */
export const GUIDE_STATUSES = [
  'draft',
  'published',
  'unpublished',
  'removed',
  'taken_down',
] as const;

export type GuideStatus = (typeof GUIDE_STATUSES)[number];

/** Only a draft can change: what buyers paid for stays as it was. */
export const VERSION_STATES = ['draft', 'published', 'superseded'] as const;

/** Up to 3 per guide (docs/product/rules.md "Guide content"). */
export const TRAVEL_STYLES = [
  'city',
  'nature',
  'beach',
  'adventure',
  'food',
  'culture',
  'nightlife',
  'road_trip',
  'backpacking',
  'solo',
  'couple',
  'friends',
  'family',
] as const;

export type TravelStyle = (typeof TRAVEL_STYLES)[number];

export const STOP_CATEGORIES = ['sleep', 'eat', 'see', 'do', 'transport', 'other'] as const;

export type StopCategory = (typeof STOP_CATEGORIES)[number];

/**
 * The limits of a guide. Texts are in characters (docs/product/rules.md "Text limits"). The database
 * checks them too, except `stopsPerDay`, `photos` and `amountEurCents`, which the editor checks.
 */
export const GUIDE_LIMITS = {
  title: { min: 5, max: 100 },
  summary: 600,
  generalTips: 3000,
  budgetTips: 1500,
  dayTitle: 100,
  dayNotes: 1000,
  stopName: 120,
  stopNotes: 2000,
  city: 100,
  placeRef: 40,

  travelYear: { min: 2000, max: 2100 },
  countries: 10,
  styles: 3,
  days: 90,
  stopsPerDay: 50,
  previewStops: 5,
  photosPerStop: 10,
  photos: 150,
  /** A budget or a price above this is a typing mistake. */
  amountEurCents: 10_000_000,
} as const;

/** Whole euros, VAT included. */
export const GUIDE_PRICE_CENTS = { min: 500, max: 5000, step: 100 } as const;

/** The random part of a guide's address: letters and digits nobody mixes up (base58). */
export const GUIDE_CODE = { length: 10, pattern: /^[1-9A-HJ-NP-Za-km-z]{10}$/ } as const;
