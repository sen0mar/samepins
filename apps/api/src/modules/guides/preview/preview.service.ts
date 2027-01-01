import type { GuidePreview, PreviewDay } from '@samepins/shared';
import { AppError } from '../../../shared/errors';
import type { PhotoLinks } from '../../photos';
import type { SellersService } from '../../sellers';
import { present, toFacts, toPhoto, toStops, type ContentRepository } from '../content';
import { groupHiddenStops } from './hidden-stops';
import type { GuideRow, PreviewRepository } from './preview.repository';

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
  content: ContentRepository;
  sellers: Pick<SellersService, 'typeOf'>;
  photoLinks: PhotoLinks;
}

export function createPreviewService(deps: GuidePreviewsDeps): GuidePreviews {
  const { repo, content, sellers, photoLinks } = deps;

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
      const [[version], days, sellerType] = await Promise.all([
        content.findVersions([guide.versionId]),
        findDays(guide.versionId, deps),
        sellers.typeOf({ id: guide.seller.id, isDemo: guide.isDemo }),
      ]);
      if (!version) throw new Error('A guide on sale has no content');

      const [cover] = await content.findPhotos([present(version.coverPhotoId)]);

      return {
        ...guide,
        ...toFacts(version),
        styles: version.styles,
        // The tips are for buyers: only that they exist shows.
        hasBudgetTips: Boolean(version.budgetTips),
        seller: { ...guide.seller, sellerType },
        cover: cover ? toPhoto(cover, photoLinks.open) : null,
        shareImageUrl: cover ? photoLinks.shareImage(cover.id) : null,
        ...days,
      };
    },
  };
}

async function findDays(
  versionId: string,
  { repo, content, photoLinks }: GuidePreviewsDeps,
): Promise<Pick<GuidePreview, 'days' | 'stopCount'>> {
  const [free, hidden, photos] = await Promise.all([
    content.findStops(versionId, { onlyFree: true }),
    repo.findHiddenStops(versionId),
    content.findStopPhotos(versionId),
  ]);

  const stops = toStops(free, photos, photoLinks.open);
  const photosOf = (stopId: string) => photos.filter((photo) => photo.stopId === stopId);
  const dayNumbers = [...new Set([...stops, ...hidden].map(({ day }) => day))].sort(
    (a, b) => a - b,
  );

  const days = dayNumbers.map((number): PreviewDay => ({
    number,
    stops: stops.filter(({ day }) => day === number).map(({ stop }) => stop),
    hidden: groupHiddenStops(
      hidden.filter(({ day }) => day === number),
      photosOf,
      photoLinks,
    ),
  }));

  return { days, stopCount: stops.length + hidden.length };
}
