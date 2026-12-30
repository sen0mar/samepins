import { getLegalText, type Language } from '@samepins/shared';
import type { ApiClient } from '~/lib/api';
import type { PublicLegalKind } from '../legal-kinds';

/** The current version of a legal text, in the page's language. */
export function legalTextQuery(api: ApiClient, kind: PublicLegalKind, locale: Language) {
  return {
    queryKey: ['legal', kind, locale],
    queryFn: () => api(getLegalText, { params: { kind }, query: { locale } }),
  } as const;
}
