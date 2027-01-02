import type { DraftFacts, EditorPhoto, EditorStop, GuideSummary } from '@samepins/shared';
import type { PhotoUrls } from '../../photos';
import { present, priceOf, type PhotoRow } from '../content';
import type { OwnGuideRow } from './repositories/guides.repository';
import type { StopRow } from './repositories/stops.repository';

type LinksOf = (photoId: string) => PhotoUrls;

/** Small pictures only: the editor shows nothing bigger, and signing a link takes time. */
export const toEditorPhoto = (photo: PhotoRow, linksOf: LinksOf): EditorPhoto => ({
  id: photo.id,
  thumbUrl: linksOf(photo.id).thumbUrl,
  width: present(photo.width),
  height: present(photo.height),
  blurData: photo.blurData,
});

export const toEditorStop = (stop: StopRow, photos: PhotoRow[], linksOf: LinksOf): EditorStop => ({
  ...stop,
  price: priceOf(stop),
  photos: photos.map((photo) => toEditorPhoto(photo, linksOf)),
});

export function toDraftFacts(
  { guide, version }: OwnGuideRow,
  cover: EditorPhoto | null,
): DraftFacts {
  const { budgetAmountMinor: amountMinor, budgetCurrency: currency } = version;

  return {
    ...version,
    id: guide.id,
    code: guide.code,
    status: guide.status,
    language: guide.language,
    priceCents: guide.priceCents,
    isEditable: version.state === 'draft',
    countries: version.countries ?? [],
    budget:
      amountMinor === null || !currency
        ? null
        : { amountMinor, currency, eurCents: version.budgetEurCents },
    cover,
  };
}

export function toSummary(
  { guide, version }: OwnGuideRow,
  cover: EditorPhoto | null,
): GuideSummary {
  const changedAt = Math.max(guide.updatedAt.getTime(), version.updatedAt.getTime());

  return {
    id: guide.id,
    code: guide.code,
    status: guide.status,
    priceCents: guide.priceCents,
    title: version.title,
    cover,
    hasDraft: version.state === 'draft',
    updatedAt: new Date(changedAt).toISOString(),
  };
}
