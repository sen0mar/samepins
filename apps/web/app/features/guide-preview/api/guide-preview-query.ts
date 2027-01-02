import type { ApiClient } from '~/lib/api';

/** What everyone can see of a guide. */
export function guidePreviewQuery(api: ApiClient, code: string) {
  return {
    queryKey: ['guide', code, 'preview'],
    queryFn: () => api('get', '/api/v1/public/guides/:code', { params: { code } }),
  } as const;
}
