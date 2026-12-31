import { getGuideViewer, getPurchase, type Language } from '@samepins/shared';
import { queryOptions } from '@tanstack/react-query';
import { browserApi } from '~/lib/api';

/** Whether this person can buy a guide. Always asked again: signing in or paying changes it. */
export const viewerQuery = (code: string, locale: Language) =>
  queryOptions({
    queryKey: ['guide', code, 'viewer', locale],
    queryFn: () => browserApi(getGuideViewer, { params: { code }, query: { locale } }),
    staleTime: 0,
    retry: false,
  });

export const purchaseQuery = (id: string) =>
  queryOptions({
    queryKey: ['purchase', id],
    queryFn: () => browserApi(getPurchase, { params: { id } }),
    staleTime: 0,
    // It is asked again and again anyway.
    retry: false,
  });
