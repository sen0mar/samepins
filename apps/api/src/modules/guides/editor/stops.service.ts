import { GUIDE_LIMITS, type EditorStop, type StopInput, type StopPatch } from '@samepins/shared';
import type { PhotoLinks, PhotosInUse } from '../../photos';
import { guideFull, notFound, type Drafts } from './drafts.service';
import { withEuros, type ToEuros } from './money';
import { moveStop, type Place } from './move-stop';
import type { GuideKey, OpenDraft } from './repositories/draft.repository';
import type { StopChange, StopRow } from './repositories/stops.repository';
import { toEditorStop } from './to-draft';

/** A stop of a guide, as the address of a request names it. */
export interface StopKey extends GuideKey {
  dayId: string;
  stopId: string;
}

export interface StopsService {
  /** Adds a stop at the end of a day. */
  add: (key: GuideKey & { dayId: string }, stop: StopInput) => Promise<EditorStop>;
  /** Changes what the patch names, and moves it if it names a day or a position. */
  change: (key: StopKey, patch: StopPatch) => Promise<EditorStop>;
  delete: (key: StopKey) => Promise<void>;
}

export interface StopsDeps {
  drafts: Drafts;
  photos: PhotosInUse;
  photoLinks: Pick<PhotoLinks, 'personal'>;
  toEuros: ToEuros;
}

export function createStopsService(deps: StopsDeps): StopsService {
  const { drafts, photos, toEuros } = deps;
  const answer = answerWith(deps.photoLinks);

  return {
    add: async ({ dayId, ...key }, { price, pinFromPhotoId, ...stop }) => {
      const priceColumns = await toPriceColumns(price, toEuros);

      return drafts.change(key, async (draft) => {
        const position = await placeAtEnd(draft, dayId);
        await forgetPlace(draft, pinFromPhotoId, photos);

        return answer(
          draft,
          await draft.stops.insert({ ...stop, ...priceColumns, dayId, position }),
        );
      });
    },

    change: async ({ dayId, stopId, ...key }, { price, pinFromPhotoId, ...patch }) => {
      const priceColumns = await toPriceColumns(price, toEuros);
      const { dayId: toDay, position, ...facts } = patch;
      const change = { ...withConsequences(facts), ...priceColumns };

      return drafts.change(key, async (draft) => {
        await findStop(draft, stopId, dayId);
        await forgetPlace(draft, pinFromPhotoId, photos);
        if (toDay !== undefined || position !== undefined) {
          const to: Place = { dayId: toDay ?? dayId, position };
          await moveStop(draft, { stopId, from: dayId, to });
        }

        return answer(draft, await draft.stops.update(stopId, change));
      });
    },

    delete: ({ dayId, stopId, ...key }) =>
      drafts.change(key, async (draft) => {
        const { stops, tx } = draft;
        await findStop(draft, stopId, dayId);

        await photos.letGo(await stops.findPhotoIds([stopId]), tx);
        await stops.delete(stopId);
        await stops.order(await stops.findIds(dayId));
      }),
  };
}

/** A stop as the editor shows it, with the photos it has now. */
export const answerWith =
  ({ personal }: StopsDeps['photoLinks']) =>
  async ({ content, versionId }: OpenDraft, stop: StopRow): Promise<EditorStop> =>
    toEditorStop(stop, await content.findStopPhotos(versionId, stop.id), personal);

export async function findStop(
  { stops }: OpenDraft,
  stopId: string,
  dayId?: string,
): Promise<StopRow> {
  const [stop] = await stops.find([stopId]);
  if (!stop || (dayId && stop.dayId !== dayId)) throw notFound('stop');

  return stop;
}

async function placeAtEnd({ days, stops }: OpenDraft, dayId: string): Promise<number> {
  if (!(await days.findIds()).includes(dayId)) throw notFound('day');

  const position = (await stops.findIds(dayId)).length + 1;
  if (position > GUIDE_LIMITS.stopsPerDay) throw guideFull('stops on this day');

  return position;
}

/** The photo has given the stop its pin: that is all its place was for. */
async function forgetPlace(
  { sellerId, tx }: OpenDraft,
  photoId: string | undefined,
  photos: PhotosInUse,
): Promise<void> {
  if (photoId) await photos.forgetGps({ id: photoId, ownerId: sellerId }, tx);
}

/** What else has to change with these facts. */
const withConsequences = (facts: StopChange): StopChange => ({
  // The old place doesn't belong to a new pin.
  ...(facts.location && { placeRef: null }),
  ...(facts.isAdult && { previewPosition: null }),
  ...facts,
});

type PriceColumns = Pick<StopChange, 'priceAmountMinor' | 'priceCurrency' | 'priceEurCents'>;

async function toPriceColumns(price: StopInput['price'], toEuros: ToEuros): Promise<PriceColumns> {
  if (price === undefined) return {};

  const money = price && (await withEuros(price, toEuros));

  return {
    priceAmountMinor: money?.amountMinor ?? null,
    priceCurrency: money?.currency ?? null,
    priceEurCents: money?.eurCents ?? null,
  };
}
