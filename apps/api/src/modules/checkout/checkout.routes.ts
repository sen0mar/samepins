import { getGuideViewer } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { ViewerService } from './viewer.service';

export function checkoutRoutes(viewers: ViewerService): ImplementedRoute[] {
  return [
    implement(getGuideViewer, ({ params, user, refusal, req }) =>
      viewers.viewerOf(params.code, {
        user,
        isSuspended: refusal?.code === 'ACCOUNT_SUSPENDED',
        country: req.get('cloudfront-viewer-country'),
      }),
    ),
  ];
}
