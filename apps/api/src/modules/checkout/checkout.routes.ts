import { getGuideViewer, startCheckout } from '@samepins/shared';
import type { Request } from 'express';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { CheckoutService } from './checkout.service';
import type { ViewerService } from './viewer.service';

export interface CheckoutRoutesDeps {
  viewers: ViewerService;
  checkout: CheckoutService;
}

export function checkoutRoutes({ viewers, checkout }: CheckoutRoutesDeps): ImplementedRoute[] {
  return [
    implement(getGuideViewer, ({ params, query, user, refusal, req }) =>
      viewers.viewerOf(
        params.code,
        { user, isSuspended: refusal?.code === 'ACCOUNT_SUSPENDED', country: countryOf(req) },
        query.locale,
      ),
    ),

    implement(startCheckout, async ({ body, user, req }) => ({
      checkoutUrl: await checkout.start(
        { user, isSuspended: false, country: countryOf(req) },
        body,
      ),
    })),
  ];
}

const countryOf = (req: Request) => req.get('cloudfront-viewer-country');
