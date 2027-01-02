import type { Language } from '@samepins/shared';
import { queryOptions } from '@tanstack/react-query';
import { browserApi } from '~/lib/api';

/** The Terms someone accepts now: the API remembers which version it was. */
export const termsQuery = (locale: Language) =>
  queryOptions({
    queryKey: ['legal', 'terms', locale],
    queryFn: () =>
      browserApi('get', '/api/v1/public/legal/:kind', {
        params: { kind: 'terms' },
        query: { locale },
      }),
  });
