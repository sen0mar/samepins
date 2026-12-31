import { getGuidePreview } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../../shared/contract';
import type { GuidePreviews } from './preview.service';

export function guidePreviewRoutes(previews: GuidePreviews): ImplementedRoute[] {
  return [implement(getGuidePreview, ({ params }) => previews.preview(params.code))];
}
