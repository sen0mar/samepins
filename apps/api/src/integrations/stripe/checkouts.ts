import type { Language } from '@samepins/shared';
import type { Stripe } from 'stripe';
import { ask, hasCode } from './ask';

/** A payment page to open, on the seller's own Stripe account. */
export interface NewCheckout {
  accountId: string;
  purchaseId: string;
  title: string;
  priceCents: number;
  /** Our part, which Stripe sends us from the payment. */
  applicationFeeCents: number;
  buyerEmail: string;
  language: Language;
  expiresAt: Date;
  successUrl: string;
  cancelUrl: string;
  /** Comes back with every message about this payment. The seller can read it. */
  notes: Record<string, string>;
}

/** Where to find a payment page: each seller has their own. */
interface CheckoutKey {
  accountId: string;
  sessionId: string;
}

/** A payment page, as Stripe tells it now. */
export interface Checkout extends CheckoutKey {
  /** Where the buyer pays, while it is open. */
  url: string | null;
  status: 'open' | 'complete' | 'expired';
  isPaid: boolean;
  totalCents: number | null;
  /** In small letters, as Stripe writes it. */
  currency: string | null;
  livemode: boolean;
  /** Our part of a payment. Null when nobody paid us any: then it isn't a sale of ours. */
  feeCents: number | null;
  notes: Record<string, string>;
  expiresAt: Date;
  paymentIntentId: string | null;
  chargeId: string | null;
  /** Where the bank of the card is. */
  cardCountry: string | null;
}

export interface CheckoutGateway {
  openCheckout: (checkout: NewCheckout) => Promise<Checkout>;
  /** Undefined when Stripe doesn't know it, or the seller has disconnected their account. */
  findCheckout: (key: CheckoutKey) => Promise<Checkout | undefined>;
  /** Closes the page, so nobody can pay there any more. Says how it ended: maybe just paid. */
  closeCheckout: (key: CheckoutKey) => Promise<Checkout | undefined>;
}

/** With the card that paid. */
const EXPANDED = { expand: ['payment_intent.latest_charge'] };

export function createCheckoutGateway(stripe: Stripe): CheckoutGateway {
  const { sessions } = stripe.checkout;

  /**
   * Asked as ourselves, not as the seller: Stripe only knows a fee here if we received it. That is
   * what a seller can't make up on their own account.
   */
  const isOurFee = async (feeId: string): Promise<boolean> => {
    try {
      await stripe.applicationFees.retrieve(feeId);

      return true;
    } catch (error) {
      if (hasCode(error, 'resource_missing')) return false;

      throw error;
    }
  };

  const read = async (session: Stripe.Checkout.Session, accountId: string): Promise<Checkout> => {
    const payment = expanded(session.payment_intent);
    const charge = expanded(payment?.latest_charge);
    const feeId = idOf(charge?.application_fee);
    const isPaidToUs = feeId !== undefined && (await isOurFee(feeId));

    return {
      ...pageOf(session, accountId),
      paymentIntentId: payment?.id ?? null,
      chargeId: charge?.id ?? null,
      cardCountry: charge?.payment_method_details?.card?.country ?? null,
      feeCents: isPaidToUs ? (payment?.application_fee_amount ?? null) : null,
    };
  };

  const findCheckout = ({ accountId, sessionId }: CheckoutKey) =>
    ask(async () => {
      try {
        const session = await sessions.retrieve(sessionId, EXPANDED, { stripeAccount: accountId });

        return await read(session, accountId);
      } catch (error) {
        if (hasCode(error, 'resource_missing', 'account_invalid')) return undefined;

        throw error;
      }
    });

  return {
    openCheckout: (checkout) =>
      ask(async () => {
        const { accountId, purchaseId } = checkout;
        const session = await sessions.create(sessionFor(checkout), {
          stripeAccount: accountId,
          idempotencyKey: `checkout:${purchaseId}`,
        });

        return await read(session, accountId);
      }),

    findCheckout,

    closeCheckout: async (key) => {
      const checkout = await findCheckout(key);
      if (checkout?.status !== 'open') return checkout;

      return ask(async () => {
        const session = await sessions.expire(key.sessionId, EXPANDED, {
          stripeAccount: key.accountId,
        });

        return await read(session, key.accountId);
      });
    },
  };
}

function sessionFor(checkout: NewCheckout): Stripe.Checkout.SessionCreateParams {
  const { title, priceCents, applicationFeeCents, notes } = checkout;

  return {
    mode: 'payment',
    // Cards only. With them come Apple Pay and Google Pay, where the seller has them on.
    allowed_payment_method_types: ['card'],
    // Always in euros: the receipt and our books are.
    adaptive_pricing: { enabled: false },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: priceCents,
          product_data: { name: title },
        },
      },
    ],
    payment_intent_data: { application_fee_amount: applicationFeeCents, metadata: notes },
    metadata: notes,
    customer_email: checkout.buyerEmail,
    locale: checkout.language,
    expires_at: Math.floor(checkout.expiresAt.getTime() / 1000),
    success_url: checkout.successUrl,
    cancel_url: checkout.cancelUrl,
  };
}

function pageOf(session: Stripe.Checkout.Session, accountId: string) {
  return {
    accountId,
    sessionId: session.id,
    url: session.url,
    status: statusOf(session),
    isPaid: session.payment_status === 'paid',
    totalCents: session.amount_total,
    currency: session.currency,
    livemode: session.livemode,
    notes: session.metadata ?? {},
    expiresAt: new Date(session.expires_at * 1000),
  };
}

/** Anything Stripe may add one day is safest as `complete`: neither reused nor thrown away. */
function statusOf({ status }: Stripe.Checkout.Session): Checkout['status'] {
  if (status === 'open') return 'open';

  return status === 'expired' ? 'expired' : 'complete';
}

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === 'object' ? value?.id : value;

/** Stripe gives an id, or the whole thing where we asked for it. */
const expanded = <Thing extends object>(value: string | Thing | null | undefined) =>
  typeof value === 'object' && value !== null ? value : undefined;
