import type { Language } from '@samepins/shared';

/** One namespace per feature, so a page loads only the text it shows. */
export const NAMESPACES = ['common', 'errors', 'status'] as const;

export type Namespace = (typeof NAMESPACES)[number];

/** The text of every namespace, typed from English, the source language. */
export interface Resources {
  common: Record<string, unknown>;
  errors: Record<string, unknown>;
  status: Record<string, unknown>;
}

/** Loads the given namespaces of one language (each file is its own chunk in the browser). */
export function loadResources<Wanted extends Namespace>(
  language: Language,
  namespaces: readonly Wanted[],
): Promise<Pick<Resources, Wanted>> {
  return Promise.reject(new Error(`not implemented: ${language} ${namespaces.join()}`));
}
