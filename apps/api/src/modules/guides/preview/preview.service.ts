import { slugOf, type GuidePreview, type PreviewDay, type PublicPhoto } from '@samepins/shared';
import { AppError } from '../../../shared/errors';
import type { PhotoLinks } from '../../photos';
import type { SellersService } from '../../sellers';
import { groupHiddenStops } from './hidden-stops';
import type {
  GuideRow,
  OpenStopRow,
  PhotoRow,
  PreviewRepository,
  StopPhotoRow,
  VersionRow,
} from './preview.repository';

/** A guide that is on sale. */
export type GuideOnSale = GuideRow & { versionId: string; priceCents: number; title: string };

export interface GuidePreviews {
  /** What everyone may see of a guide (docs/product/rules.md "Preview"). */
  preview: (code: string) => Promise<GuidePreview>;
  /** Throws a 404 for a guide nobody has heard of, a 410 for one that isn't sold any more. */
  findOnSale: (code: string) => Promise<GuideOnSale>;
}

export interface GuidePreviewsDeps {
  repo: PreviewRepository;
  sellers: Pick<SellersService, 'typeOf'>;
  photoLinks: PhotoLinks;
}

export function createPreviewService(deps: GuidePreviewsDeps): GuidePreviews {
  const { repo, sellers, photoLinks } = deps;

  const findOnSale = async (code: string): Promise<GuideOnSale> => {
    const guide = await repo.findGuide(code);
    // A demo guide would end up in CloudFront's copy of the page, for everyone.
    if (!guide || guide.isDemo || guide.status === 'draft') {
      throw new AppError(404, 'NOT_FOUND', 'There is no such guide');
    }

    const { status, versionId, priceCents } = guide;
    if (status !== 'published' || !versionId || priceCents === null) {
      throw new AppError(410, 'GUIDE_GONE', 'This guide is not for sale any more');
    }

    return { ...guide, versionId, priceCents, title: present(guide.title) };
  };

  return {
    findOnSale,

    preview: async (code) => {
      const guide = await findOnSale(code);
      const [version, days, sellerType] = await Promise.all([
        repo.findVersion(guide.versionId),
        findDays(guide.versionId, deps),
        sellers.typeOf({ id: guide.seller.id, isDemo: guide.isDemo }),
      ]);
      if (!version) throw new Error('A guide on sale has no content');

      const cover = version.coverPhotoId && (await repo.findPhoto(version.coverPhotoId));

      return {
        ...guide,
        ...contentOf(version),
        seller: { ...guide.seller, sellerType },
        cover: cover ? toPublicPhoto(cover, photoLinks) : null,
        shareImageUrl: cover ? photoLinks.shareImage(cover.id) : null,
        ...days,
      };
    },
  };
}

/** The parts of a version that everyone sees. The tips are for buyers: only that they exist shows. */
function contentOf(version: VersionRow) {
  const { title, summary, countries, travelMonth, travelYear, lengthDays, styles } = version;
  const { budgetAmountMinor, budgetCurrency, budgetEurCents, budgetTips } = version;

  return {
    slug: slugOf(present(title)),
    title: present(title),
    summary: present(summary),
    countries: present(countries),
    travelMonth: present(travelMonth),
    travelYear: present(travelYear),
    lengthDays: present(lengthDays),
    styles,
    budget: {
      amountMinor: present(budgetAmountMinor),
      currency: present(budgetCurrency),
      eurCents: budgetEurCents,
    },
    hasBudgetTips: Boolean(budgetTips),
  };
}

/** Only a draft may miss something: the database checks it when a version is published. */
function present<Value>(value: Value | null): Value {
  if (value === null) throw new Error('A published version misses something');

  return value;
}

async function findDays(
  versionId: string,
  { repo, photoLinks }: GuidePreviewsDeps,
): Promise<Pick<GuidePreview, 'days' | 'stopCount'>> {
  const [open, hidden, photos] = await Promise.all([
    repo.findOpenStops(versionId),
    repo.findHiddenStops(versionId),
    repo.findStopPhotos(versionId),
  ]);

  const photosByStop = Map.groupBy(photos, (photo) => photo.stopId);
  const photosOf = (stopId: string) => photosByStop.get(stopId) ?? [];
  const dayNumbers = [...new Set([...open, ...hidden].map(({ day }) => day))].sort((a, b) => a - b);

  const days = dayNumbers.map((number): PreviewDay => ({
    number,
    stops: open.flatMap((row, index) =>
      row.day === number ? [toStop(row, index + 1, photosOf(row.stop.id), photoLinks)] : [],
    ),
    hidden: groupHiddenStops(
      hidden.filter(({ day }) => day === number),
      photosOf,
      photoLinks,
    ),
  }));

  return { days, stopCount: open.length + hidden.length };
}

// eslint-disable-next-line soft/max-params -- One row, its number, and what its photos need.
function toStop(
  { stop }: OpenStopRow,
  number: number,
  photos: StopPhotoRow[],
  links: PhotoLinks,
): PreviewDay['stops'][number] {
  const { priceAmountMinor: amountMinor, priceCurrency: currency, priceEurCents: eurCents } = stop;

  return {
    ...stop,
    number,
    price: amountMinor === null || !currency ? null : { amountMinor, currency, eurCents },
    photos: photos.map((photo) => toPublicPhoto(photo, links)),
  };
}

const toPublicPhoto = (photo: PhotoRow, links: PhotoLinks): PublicPhoto => ({
  ...links.open(photo.id),
  width: present(photo.width),
  height: present(photo.height),
  blurData: photo.blurData,
});
