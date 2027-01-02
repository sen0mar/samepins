import { slugOf, type GuideFacts, type GuidePhoto, type GuideStop } from '@samepins/shared';
import type { PhotoUrls } from '../../photos';
import type { PhotoRow, StopPhotoRow, StopRow, VersionRow } from './content.repository';

/** Signs the links to a photo, for as long as this reader may have them. */
type LinksOf = (photoId: string) => PhotoUrls;

/** Only a draft may miss something: the database checks it when a version is published. */
export function present<Value>(value: Value | null): Value {
  if (value === null) throw new Error('A published version misses something');

  return value;
}

/** What everyone may know about a version. Its tips and its stops are not here. */
export function toFacts(version: VersionRow): Omit<GuideFacts, 'code' | 'language' | 'cover'> {
  const { title, summary, countries, travelMonth, travelYear, lengthDays } = version;
  const { budgetAmountMinor, budgetCurrency, budgetEurCents } = version;

  return {
    slug: slugOf(present(title)),
    title: present(title),
    summary: present(summary),
    countries: present(countries),
    travelMonth: present(travelMonth),
    travelYear: present(travelYear),
    lengthDays: present(lengthDays),
    budget: {
      amountMinor: present(budgetAmountMinor),
      currency: present(budgetCurrency),
      eurCents: budgetEurCents,
    },
  };
}

export const toPhoto = (photo: PhotoRow, linksOf: LinksOf): GuidePhoto => ({
  ...linksOf(photo.id),
  width: present(photo.width),
  height: present(photo.height),
  blurData: photo.blurData,
});

export interface NumberedStop {
  day: number;
  stop: GuideStop;
}

/** Stops in the order of the trip, numbered from 1, with their photos. */
export function toStops(rows: StopRow[], photos: StopPhotoRow[], linksOf: LinksOf): NumberedStop[] {
  const photosByStop = Map.groupBy(photos, (photo) => photo.stopId);

  return rows.map(({ day, stop }, index) => ({
    day,
    stop: {
      ...stop,
      number: index + 1,
      price: priceOf(stop),
      photos: (photosByStop.get(stop.id) ?? []).map((photo) => toPhoto(photo, linksOf)),
    },
  }));
}

export function priceOf(stop: StopRow['stop']): GuideStop['price'] {
  const { priceAmountMinor: amountMinor, priceCurrency: currency, priceEurCents: eurCents } = stop;

  return amountMinor === null || !currency ? null : { amountMinor, currency, eurCents };
}
