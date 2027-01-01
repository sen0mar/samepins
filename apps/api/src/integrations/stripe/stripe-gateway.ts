import { OPERATOR, type SellerCountry } from '@samepins/shared';
import { Stripe } from 'stripe';
import { AppError } from '../../shared/errors';
import { ask, hasCode, unavailable } from './ask';
import { createCheckoutGateway, type CheckoutGateway } from './checkouts';
import { progressOf, type SellerProgress } from './seller-progress';

const TIMEOUT_MS = 10_000;

/**
 * What buyers see on Stripe's page, its receipts and their bank statement. Without it Stripe shows
 * the seller's own name and email. After the sign-up, Stripe lets only the seller change the
 * statement name and the support details.
 */
const PUBLIC_DETAILS = {
  profile: { doing_business_as: 'Samepins', business_url: OPERATOR.website },
  merchant: {
    statement_descriptor: { descriptor: 'SAMEPINS' },
    support: { email: OPERATOR.email, url: OPERATOR.website },
  },
};

/** A message from Stripe that something happened, without its contents. */
export interface StripeEvent {
  id: string;
  type: string;
  /** The seller's Stripe account it is about. */
  accountId: string | null;
  /** The payment page it is about, if any: what happened there is asked again. */
  checkoutSessionId: string | null;
  livemode: boolean;
  createdAt: Date;
}

/** What Stripe needs to know to open an account: it asks the seller for the rest. */
interface NewStripeAccount {
  userId: string;
  /** Stripe never lets it change. */
  country: SellerCountry;
}

/** Stripe in one mode: test, or real money (docs/backend/stripe.md). */
export interface StripeGateway extends CheckoutGateway {
  /** Opens a Stripe account for a seller, and gives its id. */
  createAccount: (seller: NewStripeAccount) => Promise<string>;
  /** Stripe's own page, where the seller says who they are. Works once, for a few minutes. */
  onboardingUrl: (accountId: string, returnUrl: string) => Promise<string>;
  /** Undefined once the seller has disconnected their account from ours. */
  findAccount: (accountId: string) => Promise<SellerProgress | undefined>;
  /** Refuses a message Stripe didn't sign. `body` is what arrived, byte for byte. */
  readEvent: (body: Buffer, signature: string) => StripeEvent;
}

export interface StripeGatewaySettings {
  secretKey: string;
  webhookSecret: string | undefined;
}

export function createStripeGateway(settings: StripeGatewaySettings): StripeGateway {
  const { secretKey, webhookSecret } = settings;
  const stripe = new Stripe(secretKey, { timeout: TIMEOUT_MS, telemetry: false });

  return {
    ...createCheckoutGateway(stripe),

    createAccount: async ({ userId, country }) => {
      const { id } = await ask(() =>
        stripe.v2.core.accounts.create({
          dashboard: 'full',
          identity: { country },
          defaults: {
            responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' },
            profile: PUBLIC_DETAILS.profile,
          },
          configuration: {
            merchant: {
              capabilities: { card_payments: { requested: true } },
              ...PUBLIC_DETAILS.merchant,
            },
          },
          metadata: { userId },
        }),
      );

      return id;
    },

    onboardingUrl: async (accountId, returnUrl) => {
      const { url } = await ask(() =>
        stripe.v2.core.accountLinks.create({
          account: accountId,
          use_case: {
            type: 'account_onboarding',
            account_onboarding: { refresh_url: returnUrl, return_url: returnUrl },
          },
        }),
      );

      return url;
    },

    findAccount: (accountId) =>
      ask(async () => {
        try {
          return progressOf(await stripe.accounts.retrieve(accountId));
        } catch (error) {
          if (hasCode(error, 'account_invalid')) return undefined;

          throw error;
        }
      }),

    readEvent: (body, signature) => {
      if (!webhookSecret) throw unavailable(new Error('This webhook has no secret yet'));

      return summaryOf(
        verified(() => stripe.webhooks.constructEvent(body, signature, webhookSecret)),
      );
    },
  };
}

/** Stripe's error for a wrong signature holds the whole message, so it must not travel further. */
function verified(read: () => Stripe.Event): Stripe.Event {
  try {
    return read();
  } catch {
    throw new AppError(400, 'VALIDATION_FAILED', 'The signature is not valid');
  }
}

function summaryOf(event: Stripe.Event): StripeEvent {
  const { id, type, account, livemode, created, data } = event;

  return {
    id,
    type,
    accountId: account ?? null,
    checkoutSessionId: data.object.object === 'checkout.session' ? data.object.id : null,
    livemode,
    createdAt: new Date(created * 1000),
  };
}
