import {
  EU_COUNTRIES,
  type BuyBlockReason,
  type GuideViewer,
  type Language,
  type Me,
} from '@samepins/shared';
import type { GuideOnSale, GuidePreviews } from '../guides';
import type { LegalService } from '../legal';
import type { ProfilesService } from '../profiles';
import type { PurchasesService } from '../purchases';
import type { SellersService, Till } from '../sellers';

/** Who looks at a guide. */
export interface Viewer {
  user: Me | undefined;
  isSuspended: boolean;
  /** Where they are, as CloudFront sees it. */
  country: string | undefined;
}

/** Where someone stands with one guide. */
export interface Standing {
  guide: GuideOnSale;
  /** Where to pay. Undefined while its seller can't be paid. */
  till: Till | undefined;
  /** The first reason why they can't buy it. */
  blockReason: BuyBlockReason | null;
  /** Where they are, or where the settings say so. */
  country: string | undefined;
  /** Where they said they live. */
  residence: string | null;
}

export interface ViewerService {
  standingOf: (code: string, viewer: Viewer) => Promise<Standing>;
  /** Whether someone can buy a guide, and if not the first reason why. */
  viewerOf: (code: string, viewer: Viewer, locale: Language) => Promise<GuideViewer>;
}

export interface ViewerServiceDeps {
  guides: Pick<GuidePreviews, 'findOnSale'>;
  sellers: Pick<SellersService, 'tillOf' | 'isLive'>;
  profiles: Pick<ProfilesService, 'residenceOf'>;
  purchases: Pick<PurchasesService, 'current'>;
  legal: Pick<LegalService, 'current'>;
  /** Where everyone is on a laptop, which has no CloudFront. Never set in prod. */
  devViewerCountry?: string | undefined;
}

export function createViewerService(deps: ViewerServiceDeps): ViewerService {
  const { guides, sellers, profiles, purchases, legal, devViewerCountry } = deps;

  const standingOf = async (code: string, viewer: Viewer): Promise<Standing> => {
    const guide = await guides.findOnSale(code);
    const { user } = viewer;
    const country = viewer.country ?? devViewerCountry;

    const [till, residence, purchase] = await Promise.all([
      sellers.tillOf({ id: guide.seller.id, isDemo: guide.isDemo }),
      user ? profiles.residenceOf(user.id) : null,
      user &&
        purchases.current({
          buyerId: user.id,
          guideId: guide.id,
          livemode: sellers.isLive(guide),
        }),
    ]);

    const isSeller = user?.id === guide.seller.id;
    // One that is still being paid doesn't count: they can go on with it.
    const isOwned = purchase !== undefined && purchase.status !== 'pending';

    const blockReason =
      reasonOfGuide({ isOwned, isSeller, isForSale: till !== undefined }) ??
      reasonOfVisit({ ...viewer, country }) ??
      (user && (reasonOfPerson(user, guide) ?? reasonOfResidence(residence))) ??
      null;

    return { guide, till, blockReason, country, residence };
  };

  return {
    standingOf,

    viewerOf: async (code, viewer, locale) => {
      const [{ till, blockReason }, waiver] = await Promise.all([
        standingOf(code, viewer),
        legal.current('withdrawal_waiver', locale),
      ]);

      return {
        owned: blockReason === 'owned',
        isOwnGuide: blockReason === 'own_guide',
        canBuy: blockReason === null,
        blockReason,
        waiverTextId: waiver.id,
        waiverText: waiver.body,
        isTest: till?.livemode === false,
      };
    },
  };
}

function reasonOfGuide(is: {
  isOwned: boolean;
  isSeller: boolean;
  isForSale: boolean;
}): BuyBlockReason | undefined {
  if (is.isOwned) return 'owned';
  if (is.isSeller) return 'own_guide';

  return is.isForSale ? undefined : 'seller_unavailable';
}

function reasonOfVisit({ user, isSuspended, country }: Viewer): BuyBlockReason | undefined {
  // Not knowing where someone is blocks them too: buyers must be in the EU.
  if (!country || !isInEu(country)) return 'not_eu_location';
  if (isSuspended) return 'suspended';

  return user ? undefined : 'sign_in';
}

function reasonOfPerson(user: Me, guide: { isAdult: boolean }): BuyBlockReason | undefined {
  // Demo guides never get this far, so this one is real.
  if (user.isDemo) return 'demo_real_guide';

  return guide.isAdult && !user.isAdult ? 'age_needed' : undefined;
}

function reasonOfResidence(country: string | null): BuyBlockReason | undefined {
  if (country === null) return 'residence_missing';

  return isInEu(country) ? undefined : 'not_eu_residence';
}

const isInEu = (country: string) => (EU_COUNTRIES as readonly string[]).includes(country);
