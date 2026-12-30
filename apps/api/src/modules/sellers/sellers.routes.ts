import { createOnboardingLink, getSeller, startSelling } from '@samepins/shared';
import { implement, type ImplementedRoute } from '../../shared/contract';
import type { SellersService } from './sellers.service';

export function sellersRoutes(sellers: SellersService): ImplementedRoute[] {
  return [
    implement(getSeller, ({ user }) => sellers.status(user)),

    implement(startSelling, async ({ user, body }) => ({
      onboardingUrl: await sellers.start(user, body),
    })),

    implement(createOnboardingLink, async ({ user, body }) => ({
      onboardingUrl: await sellers.continueOnboarding(user, body.locale),
    })),
  ];
}
