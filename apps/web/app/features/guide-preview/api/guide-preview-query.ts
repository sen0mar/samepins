import { getGuidePreview } from '@samepins/shared';
import type { ApiClient } from '~/lib/api';

/** What everyone can see of a guide. */
export function guidePreviewQuery(api: ApiClient, code: string) {
  return {
    queryKey: ['guide', code, 'preview'],
    queryFn: () => api(getGuidePreview, { params: { code } }),
  } as const;
}
