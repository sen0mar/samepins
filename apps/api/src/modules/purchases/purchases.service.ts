import type { Tx } from '@samepins/db';
import type { EmailContent } from '@samepins/emails';
import {
  localizedPath,
  readerPath,
  slugOf,
  type Language,
  type PurchaseStatus,
} from '@samepins/shared';
import type { Logger } from 'pino';
import type { Checkout } from '../../integrations/stripe';
import { AppError } from '../../shared/errors';
import type { Notify } from '../notifications';
import { isFullPrice, type PurchaseNotes } from './purchase-notes';
import type {
  NewPurchase,
  PurchaseKey,
  PurchaseRow,
  PurchasesRepository,
} from './purchases.repository';

export interface PurchasesService {
  /** The one purchase of a guide that counts: paid, or being paid. */
  current: (key: PurchaseKey) => Promise<PurchaseRow | undefined>;
  /** Throws a 404 for a purchase that isn't theirs. */
  stateOf: (id: string, buyerId: string) => Promise<{ id: string; status: PurchaseStatus }>;
  /** False when the buyer has another purchase of the same guide that counts. */
  add: (purchase: NewPurchase) => Promise<boolean>;
  vatRateOf: (country: string) => Promise<number>;
  /**
   * What Stripe says now about a payment page: paid, or closed for good. Paid counts once, however
   * often it is said, and sends one receipt.
   */
  applyCheckout: (checkout: Checkout, tx: Tx) => Promise<void>;
  /** The page is closed at Stripe: the guide can be bought again. */
  giveUp: (checkoutSessionId: string) => Promise<void>;
  receiptOf: (purchaseId: string | null, language: Language) => Promise<EmailContent>;
}

export interface PurchasesServiceDeps {
  repo: PurchasesRepository;
  notes: PurchaseNotes;
  notify: Notify;
  siteUrl: string;
  logger: Logger;
}

export function createPurchasesService(deps: PurchasesServiceDeps): PurchasesService {
  const { repo, siteUrl } = deps;

  return {
    current: repo.findCurrent,

    stateOf: async (id, buyerId) => {
      const purchase = await repo.findOwn(id, buyerId);
      if (!purchase) throw new AppError(404, 'NOT_FOUND', 'There is no such purchase');

      return purchase;
    },

    add: (purchase) => repo.insert(purchase),

    vatRateOf: async (country) => {
      const rate = await repo.findVatRate(country);
      if (rate === undefined) throw new Error(`No VAT rate for ${country}`);

      return rate;
    },

    applyCheckout: async (checkout, tx) => {
      if (checkout.isPaid) await applyPayment(checkout, tx, deps);
      else if (checkout.status === 'expired') await repo.markExpired(checkout.sessionId, tx);
    },

    giveUp: (checkoutSessionId) => repo.markExpired(checkoutSessionId),

    receiptOf: async (purchaseId, language) => {
      const found = purchaseId ? await repo.findForReceipt(purchaseId) : undefined;
      if (!found?.purchase.paidAt) throw new Error('A receipt needs a purchase that is paid');

      const { purchase, guideCode, guideTitle, sellerName, waiver } = found;
      const title = guideTitle ?? '';
      const path = readerPath({ code: guideCode, slug: slugOf(title) });
      const { id, priceCents, vatCents, vatRateBp, vatScheme, livemode } = purchase;

      return {
        template: 'purchase-receipt',
        receipt: {
          number: id,
          guideTitle: title,
          guideLink: new URL(localizedPath(language, path), siteUrl).href,
          sellerName,
          priceCents,
          vatCents,
          vatRateBp,
          isVatExempt: vatScheme === 'franchise_en_base',
          paidAt: found.purchase.paidAt.toISOString(),
          consentAt: purchase.consentAt.toISOString(),
          waiver,
          isTest: !livemode,
        },
      };
    },
  };
}

async function applyPayment(
  checkout: Checkout,
  tx: Tx,
  { repo, notes, notify, logger }: PurchasesServiceDeps,
): Promise<void> {
  const { sessionId, paymentIntentId, chargeId, cardCountry } = checkout;

  const priceCents = await repo.findPrice(sessionId, tx);

  if (priceCents === undefined) {
    // Lost with a restored backup, or not ours: a seller's own payment, or another site's test.
    const purchase = notes.read(checkout);
    if (!purchase) {
      logger.warn({ sessionId }, 'a payment that is not ours: ignored');

      return;
    }

    if (!(await repo.insert(purchase, tx))) throw new Error(`No place for payment ${sessionId}`);
  } else if (!isFullPrice(checkout, priceCents)) {
    // Someone has to look: the buyer paid something else than what our receipt would say.
    throw new Error(`Payment ${sessionId} isn't the price of its purchase`);
  }

  const paid = await repo.markPaid(
    sessionId,
    { stripePaymentIntentId: paymentIntentId, stripeChargeId: chargeId, cardCountry },
    tx,
  );
  if (!paid) return;

  await notify(
    {
      template: 'purchase-receipt',
      userId: paid.buyerId,
      language: paid.language,
      dedupeKey: `receipt:${paid.id}`,
      purchaseId: paid.id,
    },
    tx,
  );
}
