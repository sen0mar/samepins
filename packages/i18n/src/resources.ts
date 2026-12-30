import type { Language } from '@samepins/shared';
import type enCommon from './locales/en/common.json';
import type enEmails from './locales/en/emails.json';
import type enErrors from './locales/en/errors.json';
import type enStatus from './locales/en/status.json';

/** One namespace per feature, so a page loads only the text it shows. */
export const NAMESPACES = ['common', 'emails', 'errors', 'status'] as const;

export type Namespace = (typeof NAMESPACES)[number];

/** The text of every namespace, typed from English, the source language. */
export interface Resources {
  common: typeof enCommon;
  emails: typeof enEmails;
  errors: typeof enErrors;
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
    common: () => import('./locales/en/common.json'),
    emails: () => import('./locales/en/emails.json'),
    errors: () => import('./locales/en/errors.json'),
    status: () => import('./locales/en/status.json'),
  },
  es: {
    common: () => import('./locales/es/common.json'),
    emails: () => import('./locales/es/emails.json'),
    errors: () => import('./locales/es/errors.json'),
    status: () => import('./locales/es/status.json'),
  },
  it: {
    common: () => import('./locales/it/common.json'),
    emails: () => import('./locales/it/emails.json'),
    errors: () => import('./locales/it/errors.json'),
    status: () => import('./locales/it/status.json'),
  },
  fr: {
    common: () => import('./locales/fr/common.json'),
    emails: () => import('./locales/fr/emails.json'),
    errors: () => import('./locales/fr/errors.json'),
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
