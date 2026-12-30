import type { OnboardingStatus } from '@samepins/shared';
import type { Stripe } from 'stripe';

/** What we keep of a seller's Stripe account: nothing about the person. */
export interface SellerProgress {
  onboardingStatus: OnboardingStatus;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
}

export function progressOf(account: Stripe.Account): SellerProgress {
  return {
    onboardingStatus: statusOf(account),
    chargesEnabled: account.charges_enabled,
    payoutsEnabled: account.payouts_enabled,
  };
}

function statusOf(account: Stripe.Account): OnboardingStatus {
  if (waitsForSeller(account)) return 'action_needed';

  return account.charges_enabled && account.payouts_enabled ? 'complete' : 'pending';
}

/** The form isn't finished, Stripe wants something more, or it refused: only Stripe can say which. */
function waitsForSeller({ details_submitted, requirements }: Stripe.Account): boolean {
  const { currently_due, past_due, disabled_reason } = requirements ?? {};
  const isRefused = disabled_reason?.startsWith('rejected') ?? false;

  return (
    !details_submitted || Boolean(currently_due?.length) || Boolean(past_due?.length) || isRefused
  );
}
