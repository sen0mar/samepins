import type { Language } from '@samepins/shared';
import type enAuth from './locales/en/auth.json';
import type enCheckout from './locales/en/checkout.json';
import type enCommon from './locales/en/common.json';
import type enEmails from './locales/en/emails.json';
import type enErrors from './locales/en/errors.json';
import type enItinerary from './locales/en/itinerary.json';
import type enLegal from './locales/en/legal.json';
import type enLibrary from './locales/en/library.json';
import type enMap from './locales/en/map.json';
import type enPhotos from './locales/en/photos.json';
import type enPreview from './locales/en/preview.json';
import type enSell from './locales/en/sell.json';
import type enStatus from './locales/en/status.json';

/** One namespace per feature, so a page loads only the text it shows. */
export const NAMESPACES = [
  'auth',
  'checkout',
  'common',
  'emails',
  'errors',
  'itinerary',
  'legal',
  'library',
  'map',
  'photos',
  'preview',
  'sell',
  'status',
] as const;

export type Namespace = (typeof NAMESPACES)[number];

/** The text of every namespace, typed from English, the source language. */
export interface Resources {
  auth: typeof enAuth;
  checkout: typeof enCheckout;
  common: typeof enCommon;
  emails: typeof enEmails;
  errors: typeof enErrors;
  itinerary: typeof enItinerary;
  legal: typeof enLegal;
  library: typeof enLibrary;
  map: typeof enMap;
  photos: typeof enPhotos;
  preview: typeof enPreview;
  sell: typeof enSell;
  status: typeof enStatus;
}

type Loaders = {
  [Name in Namespace]: () => Promise<{ default: Resources[Name] }>;
};

/**
 * Static imports, one per file, so every bundler (Vite for the web, esbuild for the API and
 * emails) can follow them, and each language must match English's shape to type-check. No
 * `with { type: 'json' }`: the bundlers don't need it and Vite's dev server can't serve it.
 */
const LOADERS: Record<Language, Loaders> = {
  en: {
    auth: () => import('./locales/en/auth.json'),
    checkout: () => import('./locales/en/checkout.json'),
    common: () => import('./locales/en/common.json'),
    emails: () => import('./locales/en/emails.json'),
    errors: () => import('./locales/en/errors.json'),
    itinerary: () => import('./locales/en/itinerary.json'),
    legal: () => import('./locales/en/legal.json'),
    library: () => import('./locales/en/library.json'),
    map: () => import('./locales/en/map.json'),
    photos: () => import('./locales/en/photos.json'),
    preview: () => import('./locales/en/preview.json'),
    sell: () => import('./locales/en/sell.json'),
    status: () => import('./locales/en/status.json'),
  },
  es: {
    auth: () => import('./locales/es/auth.json'),
    checkout: () => import('./locales/es/checkout.json'),
    common: () => import('./locales/es/common.json'),
    emails: () => import('./locales/es/emails.json'),
    errors: () => import('./locales/es/errors.json'),
    itinerary: () => import('./locales/es/itinerary.json'),
    legal: () => import('./locales/es/legal.json'),
    library: () => import('./locales/es/library.json'),
    map: () => import('./locales/es/map.json'),
    photos: () => import('./locales/es/photos.json'),
    preview: () => import('./locales/es/preview.json'),
    sell: () => import('./locales/es/sell.json'),
    status: () => import('./locales/es/status.json'),
  },
  it: {
    auth: () => import('./locales/it/auth.json'),
    checkout: () => import('./locales/it/checkout.json'),
    common: () => import('./locales/it/common.json'),
    emails: () => import('./locales/it/emails.json'),
    errors: () => import('./locales/it/errors.json'),
    itinerary: () => import('./locales/it/itinerary.json'),
    legal: () => import('./locales/it/legal.json'),
    library: () => import('./locales/it/library.json'),
    map: () => import('./locales/it/map.json'),
    photos: () => import('./locales/it/photos.json'),
    preview: () => import('./locales/it/preview.json'),
    sell: () => import('./locales/it/sell.json'),
    status: () => import('./locales/it/status.json'),
  },
  fr: {
    auth: () => import('./locales/fr/auth.json'),
    checkout: () => import('./locales/fr/checkout.json'),
    common: () => import('./locales/fr/common.json'),
    emails: () => import('./locales/fr/emails.json'),
    errors: () => import('./locales/fr/errors.json'),
    itinerary: () => import('./locales/fr/itinerary.json'),
    legal: () => import('./locales/fr/legal.json'),
    library: () => import('./locales/fr/library.json'),
    map: () => import('./locales/fr/map.json'),
    photos: () => import('./locales/fr/photos.json'),
    preview: () => import('./locales/fr/preview.json'),
    sell: () => import('./locales/fr/sell.json'),
    status: () => import('./locales/fr/status.json'),
  },
};

/** Loads the given namespaces of one language (each file is its own chunk in the browser). */
export async function loadResources<Wanted extends Namespace>(
  language: Language,
  namespaces: readonly Wanted[],
): Promise<Pick<Resources, Wanted>> {
  const entries = await Promise.all(
    namespaces.map(async (name) => [name, (await LOADERS[language][name]()).default] as const),
  );

  return Object.fromEntries(entries) as Pick<Resources, Wanted>;
}
