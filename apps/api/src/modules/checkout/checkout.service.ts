import {
  COMMISSION_RATE_BP,
  computeSaleSplit,
  guidePath,
  localizedPath,
  slugOf,
  type Language,
  type Me,
  type VatScheme,
} from '@samepins/shared';
import { v7 as uuidv7 } from 'uuid';
import type { Checkout } from '../../integrations/stripe';
import { AppError } from '../../shared/errors';
import type { RateLimiter } from '../../shared/rate-limit';
import type { GuideOnSale } from '../guides';
import type { LegalService } from '../legal';
import type { ProfilesService } from '../profiles';
import type { PurchaseFacts, PurchaseNotes, PurchaseRow, PurchasesService } from '../purchases';
import type { Till } from '../sellers';
import { LIMITS } from './limits';
import type { Standing, Viewer, ViewerService } from './viewer.service';

/** Stripe's shortest is 30 minutes, by its own clock: one more, in case ours is behind. */
const OPEN_MINUTES = 31;

/** A second try is for two clicks at once, where the other one won. */
const TRIES = 2;

interface CheckoutInput {
  guideCode: string;
  waiverTextId: string;
  residenceCountry?: string | undefined;
  locale: Language;
}

export interface CheckoutService {
  /** Stripe's page where this buyer pays for a guide. */
  start: (viewer: Viewer & { user: Me }, input: CheckoutInput) => Promise<string>;
}

export interface CheckoutServiceDeps {
  viewers: ViewerService;
  purchases: PurchasesService;
  notes: PurchaseNotes;
  profiles: Pick<ProfilesService, 'addResidence'>;
  legal: Pick<LegalService, 'isCurrent'>;
  limiter: RateLimiter;
  vatScheme: VatScheme;
  siteUrl: string;
}

/** Everything about a sale, once it is allowed. */
interface Sale {
  buyer: Me;
  guide: GuideOnSale;
  till: Till;
  locale: Language;
  facts: Omit<PurchaseFacts, 'id'>;
}

export function createCheckoutService(deps: CheckoutServiceDeps): CheckoutService {
  const { viewers, purchases, profiles, legal, limiter } = deps;

  return {
    start: async (viewer, input) => {
      const { user: buyer } = viewer;
      await limiter.check(LIMITS.checkoutPerUser, buyer.id);

      const standing = await viewers.standingOf(input.guideCode, viewer);
      const { guide, till, residence, country } = whoMayBuy(standing, input.residenceCountry);
      if (!(await legal.isCurrent('withdrawal_waiver', input.waiverTextId))) {
        throw new AppError(409, 'WAIVER_CHANGED', 'Read and accept the current text');
      }
      if (standing.residence === null) await profiles.addResidence(buyer.id, residence);

      const facts = {
        buyerId: buyer.id,
        guideId: guide.id,
        sellerId: guide.seller.id,
        guideVersionId: guide.versionId,
        ...(await moneyOf(guide.priceCents, residence, deps)),
        declaredCountry: residence,
        viewerCountry: country,
        consentTextId: input.waiverTextId,
        consentAt: new Date(),
        isDemo: buyer.isDemo,
        livemode: till.livemode,
      };
      const sale = { buyer, guide, till, locale: input.locale, facts };

      for (let tries = 0; tries < TRIES; tries++) {
        const before = await purchases.current(facts);
        const url = (before && (await goOn(before, sale, purchases))) ?? (await open(sale, deps));
        if (url) return url;
      }

      throw inProgress();
    },
  };
}

/** Refuses everyone who can't buy it. Saying where they live is all that may still be missing. */
function whoMayBuy(standing: Standing, answer: string | undefined) {
  const { blockReason, till } = standing;
  const residence = standing.residence ?? answer;
  const reason = blockReason === 'residence_missing' && residence ? null : blockReason;
  if (reason || !till || !residence) {
    throw new AppError(403, 'CANNOT_BUY', reason ?? 'seller_unavailable');
  }

  return { ...standing, till, residence };
}

async function moneyOf(
  priceCents: number,
  vatCountry: string,
  { purchases, vatScheme }: Pick<CheckoutServiceDeps, 'purchases' | 'vatScheme'>,
) {
  const vatRateBp = vatScheme === 'standard' ? await purchases.vatRateOf(vatCountry) : 0;
  const terms = { priceCents, vatRateBp, commissionRateBp: COMMISSION_RATE_BP };
  const { netCents, vatCents, commissionCents, applicationFeeCents } = computeSaleSplit(terms);

  return {
    ...terms,
    vatCountry,
    vatScheme,
    netCents,
    vatCents,
    commissionCents,
    applicationFeeCents,
  };
}

/**
 * What to do with a purchase that is still being paid: its page if that is still right. Otherwise
 * undefined, once nobody can pay there any more, so that a guide is never paid twice.
 */
async function goOn(
  before: PurchaseRow,
  { till, facts }: Sale,
  purchases: PurchasesService,
): Promise<string | undefined> {
  if (before.status !== 'pending') throw new AppError(403, 'CANNOT_BUY', 'owned');

  const { stripeAccountId: accountId, stripeCheckoutSessionId: sessionId } = before;
  const checkout = await till.gateway.findCheckout({ accountId, sessionId });
  if (checkout?.status === 'open' && checkout.url && hasSameTerms(before, facts)) {
    return checkout.url;
  }

  const closed = await till.gateway.closeCheckout({ accountId, sessionId });
  if (!isOver(closed, before)) throw inProgress();
  await purchases.giveUp(sessionId);

  return undefined;
}

/** A page Stripe can't tell us about (its seller has left) is over when its time is. */
const isOver = (checkout: Checkout | undefined, { expiresAt }: PurchaseRow) =>
  checkout ? checkout.status === 'expired' : expiresAt !== null && expiresAt < new Date();

/** What the buyer saw and agreed to then is what they would now. */
function hasSameTerms(before: PurchaseRow, facts: Sale['facts']): boolean {
  const names = [
    'guideVersionId',
    'priceCents',
    'vatCountry',
    'vatScheme',
    'vatRateBp',
    'commissionRateBp',
    'consentTextId',
    'livemode',
  ] as const;

  return names.every((name) => before[name] === facts[name]);
}

/** Undefined when another click was faster: its page is the one to use. */
async function open(
  { buyer, guide, till, locale, facts }: Sale,
  { purchases, notes, siteUrl }: CheckoutServiceDeps,
): Promise<string | undefined> {
  const { accountId, gateway } = till;
  const purchase = { id: uuidv7(), ...facts };
  // With its readable end: CloudFront keeps the way there without what comes after the `?`.
  const path = guidePath({ code: guide.code, slug: slugOf(guide.title) });
  const page = new URL(localizedPath(locale, path), siteUrl).href;

  // First the page, then the row: the row needs the page's id. A page without a row closes by
  // itself, and if its seller paid there after all, the notes would make the purchase again.
  const checkout = await gateway.openCheckout({
    accountId,
    purchaseId: purchase.id,
    title: guide.title,
    priceCents: facts.priceCents,
    applicationFeeCents: facts.applicationFeeCents,
    buyerEmail: buyer.email,
    language: locale,
    expiresAt: new Date(Date.now() + OPEN_MINUTES * 60_000),
    successUrl: `${page}?purchase=${purchase.id}`,
    cancelUrl: page,
    notes: notes.write(purchase, accountId),
  });
  if (!checkout.url) throw new Error('Stripe opened a payment page without an address');

  const isAdded = await purchases.add({
    ...purchase,
    stripeAccountId: accountId,
    stripeCheckoutSessionId: checkout.sessionId,
    expiresAt: checkout.expiresAt,
  });
  if (isAdded) return checkout.url;

  await gateway.closeCheckout(checkout);

  return undefined;
}

const inProgress = () =>
  new AppError(409, 'PAYMENT_IN_PROGRESS', 'A payment for this guide is being confirmed');
