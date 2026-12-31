import type { DbOrTx } from '@samepins/db';
import {
  localizedPath,
  type Language,
  type Me,
  type SellerCountry,
  type SellerStatus,
  type SellerType,
} from '@samepins/shared';
import type {
  SellerProgress,
  StripeGateway,
  StripeMode,
  StripeModes,
} from '../../integrations/stripe';
import { AppError } from '../../shared/errors';
import type { LegalService } from '../legal';
import type { SellerKey, SellerRow, SellersRepository, StripeAnswer } from './sellers.repository';

interface NewSellerInput {
  sellerType: SellerType;
  country: SellerCountry;
  agreementTextId: string;
  locale: Language;
}

/** Someone who sells, as a guide knows them. */
type Seller = Pick<Me, 'id' | 'isDemo'>;

export interface SellersService {
  status: (me: Me) => Promise<SellerStatus>;
  /** Keeps the agreement, opens a Stripe account and gives the page to go on with. */
  start: (me: Me, input: NewSellerInput) => Promise<string>;
  continueOnboarding: (me: Me, locale: Language) => Promise<string>;
  /** Private person or business, as EU law makes us tell buyers. */
  typeOf: (seller: Seller) => Promise<SellerType>;
  /** Whether Stripe lets this seller be paid today. */
  canBePaid: (seller: Seller) => Promise<boolean>;
  /** What Stripe tells us later, in the transaction of the event that said it. */
  applyProgress: (answer: StripeAnswer, tx: DbOrTx) => Promise<void>;
  applyDisconnection: (stripeAccountId: string, tx: DbOrTx) => Promise<void>;
}

export interface SellersServiceDeps {
  repo: SellersRepository;
  legal: LegalService;
  stripe: StripeModes;
  /** What ordinary accounts sell with: Stripe's test mode until the launch, then real money. */
  sellerMode: StripeMode;
  siteUrl: string;
}

export function createSellersService(deps: SellersServiceDeps): SellersService {
  const { repo, legal, stripe, sellerMode, siteUrl } = deps;

  /** Demo accounts never touch real money, whatever the others use. */
  const modeOf = ({ isDemo }: Pick<Me, 'isDemo'>) => (isDemo ? 'test' : sellerMode);

  const find = (seller: Seller) =>
    repo.find({ userId: seller.id, livemode: modeOf(seller) === 'live' });

  const sellingAs = (me: Me): { key: SellerKey; gateway: StripeGateway } => {
    const mode = modeOf(me);
    const gateway = stripe[mode];
    if (!gateway) throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Selling is not set up yet');

    return { key: { userId: me.id, livemode: mode === 'live' }, gateway };
  };

  const onboardingUrl = async (me: Me, seller: SellerRow, locale: Language) => {
    const { key, gateway } = sellingAs(me);
    const { country } = seller;
    const accountId =
      seller.stripeAccountId ??
      (await repo.keepStripeAccount(key, await gateway.createAccount({ userId: me.id, country })));

    return gateway.onboardingUrl(accountId, new URL(localizedPath(locale, '/sell'), siteUrl).href);
  };

  return {
    status: async (me) => {
      const { key, gateway } = sellingAs(me);
      const seller = await repo.find(key);
      const progress = seller && (await latestProgress(seller, gateway, repo));

      return { isTest: !key.livemode, account: progress ?? null };
    },

    start: async (me, { sellerType, country, agreementTextId, locale }) => {
      const { key } = sellingAs(me);
      await refuseUnlessAllowed(me, { sellerType, agreementTextId }, legal);

      const seller = await repo.saveAgreement({
        ...key,
        sellerType,
        country,
        agreementTextId,
        agreementAcceptedAt: new Date(),
      });

      return onboardingUrl(me, seller, locale);
    },

    continueOnboarding: async (me, locale) => {
      const seller = await repo.find(sellingAs(me).key);
      if (!seller) throw new AppError(404, 'NOT_FOUND', 'Accept the seller agreement first');

      return onboardingUrl(me, seller, locale);
    },

    typeOf: async (seller) => (await find(seller))?.sellerType ?? 'private',
    canBePaid: async (seller) => (await find(seller))?.chargesEnabled ?? false,

    applyProgress: repo.saveProgress,
    applyDisconnection: repo.forgetStripeAccount,
  };
}

async function refuseUnlessAllowed(
  me: Me,
  { sellerType, agreementTextId }: Pick<NewSellerInput, 'sellerType' | 'agreementTextId'>,
  legal: LegalService,
): Promise<void> {
  if (!me.isAdult) throw new AppError(403, 'AGE_REQUIRED', 'Sellers are 18 or older');

  if (sellerType === 'business') {
    throw new AppError(422, 'BUSINESS_NOT_AVAILABLE', 'Only private people can sell for now');
  }

  if (!(await legal.isCurrent('seller_agreement', agreementTextId))) {
    throw new AppError(409, 'AGREEMENT_CHANGED', 'Read and accept the current seller agreement');
  }
}

/** Asks Stripe while there is something to wait for; afterwards its webhooks tell us. */
async function latestProgress(
  seller: SellerRow,
  gateway: StripeGateway,
  repo: SellersRepository,
): Promise<SellerProgress> {
  const { stripeAccountId, onboardingStatus, chargesEnabled, payoutsEnabled } = seller;
  const saved = { onboardingStatus, chargesEnabled, payoutsEnabled };
  if (!stripeAccountId || onboardingStatus === 'complete') return saved;

  const askedAt = new Date();
  const progress = await gateway.findAccount(stripeAccountId);
  if (!progress) return saved;

  await repo.saveProgress({ stripeAccountId, progress, askedAt });

  return progress;
}
