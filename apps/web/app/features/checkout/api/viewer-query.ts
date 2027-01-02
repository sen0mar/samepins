import type { Language } from '@samepins/shared';
import { queryOptions } from '@tanstack/react-query';
import { browserApi } from '~/lib/api';

/** Whether this person can buy a guide. Always asked again: signing in or paying changes it. */
export const viewerQuery = (code: string, locale: Language) =>
  queryOptions({
    queryKey: ['guide', code, 'viewer', locale],
    queryFn: () =>
      browserApi('get', '/api/v1/guides/:code/viewer', { params: { code }, query: { locale } }),
    staleTime: 0,
    retry: false,
  });
