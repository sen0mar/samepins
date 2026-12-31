import type { SellerCountry } from '@samepins/shared';
import { Stripe } from 'stripe';
import { AppError } from '../../shared/errors';
import { progressOf, type SellerProgress } from './seller-progress';

const TIMEOUT_MS = 10_000;

/** A message from Stripe that something happened, without its contents. */
export interface StripeEvent {
  id: string;
  type: string;
  /** The seller's Stripe account it is about. */
  accountId: string | null;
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
export interface StripeGateway {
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
    createAccount: async ({ userId, country }) => {
      const { id } = await ask(() =>
        stripe.v2.core.accounts.create({
          dashboard: 'full',
          identity: { country },
          defaults: { responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' } },
          configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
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
          if (isDisconnected(error)) return undefined;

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

const isDisconnected = (error: unknown) =>
  error instanceof Stripe.errors.StripeError && error.code === 'account_invalid';

/** Stripe's error for a wrong signature holds the whole message, so it must not travel further. */
function verified(read: () => Stripe.Event): Stripe.Event {
  try {
    return read();
  } catch {
    throw new AppError(400, 'VALIDATION_FAILED', 'The signature is not valid');
  }
}

function summaryOf({ id, type, account, livemode, created }: Stripe.Event): StripeEvent {
  return { id, type, accountId: account ?? null, livemode, createdAt: new Date(created * 1000) };
}

async function ask<Answer>(question: () => Promise<Answer>): Promise<Answer> {
  try {
    return await question();
  } catch (error) {
    throw error instanceof Stripe.errors.StripeError ? unavailable(described(error)) : error;
  }
}

/** Only what helps to look it up at Stripe: the original also holds the answer and its headers. */
function described(error: InstanceType<typeof Stripe.errors.StripeError>): Error {
  const { type, code = 'no code', requestId = 'no request', message } = error;

  return new Error(`Stripe: ${type}, ${code}, ${requestId}: ${message}`);
}

function unavailable(cause: unknown): AppError {
  return new AppError(503, 'SERVICE_UNAVAILABLE', 'Stripe is unavailable', { cause });
}
