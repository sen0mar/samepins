import { GUIDE_LIMITS, type EditorStop } from '@samepins/shared';
import { AppError } from '../../../shared/errors';
import { guideFull, notFound } from './drafts.service';
import type { GuideKey } from './repositories/draft.repository';
import { answerWith, findStop, type StopKey, type StopsDeps } from './stops.service';

/** Which photos a stop shows, and which stops everyone sees. */
export interface StopChoicesService {
  setPhotos: (key: Omit<StopKey, 'dayId'>, photoIds: string[]) => Promise<EditorStop>;
  /** Which stops everyone can see before buying, in this order. */
  setPreview: (key: GuideKey, stopIds: string[]) => Promise<void>;
}

export function createStopChoicesService(deps: Omit<StopsDeps, 'toEuros'>): StopChoicesService {
  const { drafts, photos } = deps;
  const answer = answerWith(deps.photoLinks);

  return {
    setPhotos: ({ stopId, ...key }, photoIds) =>
      drafts.change(key, async (draft) => {
        const { stops, tx } = draft;
        const stop = await findStop(draft, stopId);

        await photos.letGo(await stops.findPhotoIds([stopId]), tx);
        await photos.use(draft.sellerId, photoIds, tx);
        await stops.setPhotos(stopId, photoIds);
        if ((await stops.countPhotos()) > GUIDE_LIMITS.photos) throw guideFull('photos');

        return answer(draft, stop);
      }),

    setPreview: (key, stopIds) =>
      drafts.change(key, async ({ stops }) => {
        const found = await stops.find(stopIds);
        if (found.length < stopIds.length) throw notFound('stop');
        if (found.some(({ isAdult }) => isAdult)) {
          throw new AppError(422, 'ADULT_STOP_IN_PREVIEW', 'Only buyers see an 18+ place');
        }

        await stops.setPreview(stopIds);
      }),
  };
}
