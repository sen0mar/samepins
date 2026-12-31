import { getLegalText, type Language, type LegalTextKind } from '@samepins/shared';
import type { ApiClient } from '~/lib/api';

/** The current version of a legal text, in the page's language. */
export function legalTextQuery(api: ApiClient, kind: LegalTextKind, locale: Language) {
  return {
    queryKey: ['legal', kind, locale],
    queryFn: () => api(getLegalText, { params: { kind }, query: { locale } }),
  } as const;
}
