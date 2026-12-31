import { VAT_SCHEMES } from '@samepins/shared';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Checkout } from '../../integrations/stripe';
import type { NewPurchase } from './purchases.repository';

const country = z.string().regex(/^[A-Z]{2}$/);
const cents = z.coerce.number().int().min(0);

/** What Stripe keeps for us with each payment, as text: enough to make the purchase again. */
const notesSchema = z.object({
  id: z.uuid(),
  buyerId: z.uuid(),
  guideId: z.uuid(),
  sellerId: z.uuid(),
  guideVersionId: z.uuid(),
  priceCents: cents,
  vatCountry: country,
  vatScheme: z.enum(VAT_SCHEMES),
  vatRateBp: cents,
  vatCents: cents,
  netCents: cents,
  commissionRateBp: cents,
  commissionCents: cents,
  applicationFeeCents: cents,
  declaredCountry: country,
  viewerCountry: country.optional(),
  consentTextId: z.uuid(),
  consentAt: z.coerce.date(),
  isDemo: z.stringbool(),
  livemode: z.stringbool(),
});

/** A purchase before its payment page exists. */
export type PurchaseFacts = z.infer<typeof notesSchema>;

export interface PurchaseNotes {
  write: (facts: PurchaseFacts, accountId: string) => Record<string, string>;
  /** Undefined when we didn't write them. */
  read: (checkout: Checkout) => NewPurchase | undefined;
}

/**
 * The notes on a payment (docs/backend/stripe.md "Rebuildable"). Signed: sellers have a Stripe
 * account of their own, where they could write such notes on a payment that isn't ours, and so
 * invent a sale. They can also copy notes that we signed, so our part must have been paid too.
 */
export function createPurchaseNotes({ hmacKey }: { hmacKey: string }): PurchaseNotes {
  const sign = (notes: Record<string, string>, accountId: string) => {
    const lines = Object.entries(notes).map(([name, value]) => `${name}=${value}`);
    const text = ['purchase', accountId, ...lines.sort()].join('\n');

    return createHmac('sha256', hmacKey).update(text).digest();
  };

  const isOurs = ({ signature = '', ...notes }: Record<string, string>, accountId: string) => {
    const given = Buffer.from(signature, 'base64url');
    const right = sign(notes, accountId);

    return given.length === right.length && timingSafeEqual(given, right);
  };

  return {
    write: (facts, accountId) => {
      const notes = Object.fromEntries(
        Object.entries(facts).flatMap(([name, value]) =>
          value === undefined ? [] : [[name, textOf(value)]],
        ),
      );

      return { ...notes, signature: sign(notes, accountId).toString('base64url') };
    },

    read: (checkout) => {
      const { accountId, sessionId, notes, expiresAt } = checkout;
      if (!isOurs(notes, accountId)) return undefined;

      const facts = notesSchema.parse(notes);
      if (!isPaymentOf(facts, checkout)) return undefined;

      return {
        ...facts,
        stripeAccountId: accountId,
        stripeCheckoutSessionId: sessionId,
        expiresAt,
      };
    },
  };
}

/** The right price, in the right money, with our part of it paid to us. */
const isPaymentOf = (facts: PurchaseFacts, checkout: Checkout) =>
  isFullPrice(checkout, facts.priceCents) &&
  checkout.feeCents === facts.applicationFeeCents &&
  checkout.livemode === facts.livemode;

export const isFullPrice = ({ totalCents, currency }: Checkout, priceCents: number) =>
  totalCents === priceCents && currency === 'eur';

const textOf = (value: string | number | boolean | Date) =>
  value instanceof Date ? value.toISOString() : String(value);
