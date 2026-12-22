import { z } from 'zod';

/**
 * UI languages (docs/frontend/platform.md "i18n"). English is the source and has no URL
 * prefix; the others live under `/es/…`, `/it/…`, `/fr/…`.
 */
export const LANGUAGES = ['en', 'es', 'it', 'fr'] as const;

export const DEFAULT_LANGUAGE = 'en' satisfies Language;

export const languageSchema = z.enum(LANGUAGES);

export type Language = z.infer<typeof languageSchema>;
