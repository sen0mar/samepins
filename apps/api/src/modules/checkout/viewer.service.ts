import { EU_COUNTRIES, type BuyBlockReason, type GuideViewer, type Me } from '@samepins/shared';
import type { GuidePreviews } from '../guides';
import type { ProfilesService } from '../profiles';
import type { SellersService } from '../sellers';

/** Who looks at a guide. */
export interface Viewer {
  user: Me | undefined;
  isSuspended: boolean;
  /** Where they are, as CloudFront sees it. */
  country: string | undefined;
}

export interface ViewerService {
  /** Whether someone can buy a guide, and if not the first reason why. */
  viewerOf: (code: string, viewer: Viewer) => Promise<GuideViewer>;
}

export interface ViewerServiceDeps {
  guides: Pick<GuidePreviews, 'findOnSale'>;
  sellers: Pick<SellersService, 'canBePaid'>;
  profiles: Pick<ProfilesService, 'residenceOf'>;
  /** Where everyone is on a laptop, which has no CloudFront. Never set in prod. */
  devViewerCountry?: string | undefined;
}

export function createViewerService({
  guides,
  sellers,
  profiles,
  devViewerCountry,
}: ViewerServiceDeps): ViewerService {
  return {
    viewerOf: async (code, viewer) => {
      const { seller, isDemo, isAdult } = await guides.findOnSale(code);
      const { user } = viewer;
      const country = viewer.country ?? devViewerCountry;

      const blockReason = (await sellers.canBePaid({ id: seller.id, isDemo }))
        ? (reasonOfVisit({ ...viewer, country }) ??
          (user &&
            (reasonOfPerson(user, { sellerId: seller.id, isAdult }) ??
              reasonOfResidence(await profiles.residenceOf(user.id)))) ??
          null)
        : 'seller_unavailable';

      return { isOwnGuide: user?.id === seller.id, canBuy: blockReason === null, blockReason };
    },
  };
}

function reasonOfVisit({ user, isSuspended, country }: Viewer): BuyBlockReason | undefined {
  // Not knowing where someone is blocks them too: buyers must be in the EU.
  if (!country || !isInEu(country)) return 'not_eu_location';
  if (isSuspended) return 'suspended';

  return user ? undefined : 'sign_in';
}

function reasonOfPerson(
  user: Me,
  guide: { sellerId: string; isAdult: boolean },
): BuyBlockReason | undefined {
  if (user.id === guide.sellerId) return 'own_guide';
  // Demo guides never get this far, so this one is real.
  if (user.isDemo) return 'demo_real_guide';

  return guide.isAdult && !user.isAdult ? 'age_needed' : undefined;
}

function reasonOfResidence(country: string | null): BuyBlockReason | undefined {
  if (country === null) return 'residence_missing';

  return isInEu(country) ? undefined : 'not_eu_residence';
}

const isInEu = (country: string) => (EU_COUNTRIES as readonly string[]).includes(country);
