import { GUIDE_LIMITS, type DayInput, type EditorDay } from '@samepins/shared';
import { AppError } from '../../../shared/errors';
import type { PhotosInUse } from '../../photos';
import { guideFull, notFound, type Drafts } from './drafts.service';
import type { GuideKey, OpenDraft } from './repositories/draft.repository';

export interface DaysService {
  /** Adds a day at the end. */
  add: (key: GuideKey, day: DayInput) => Promise<EditorDay>;
  change: (key: GuideKey, dayId: string, change: DayInput) => Promise<EditorDay>;
  /** Deletes a day with its stops; the days after it move up. */
  delete: (key: GuideKey, dayId: string) => Promise<void>;
  /** Takes every day of the draft, once: otherwise another tab has added or deleted one. */
  order: (key: GuideKey, dayIds: string[]) => Promise<void>;
}

export interface DaysDeps {
  drafts: Drafts;
  photos: PhotosInUse;
}

export const createDaysService = ({ drafts, photos }: DaysDeps): DaysService => ({
  add: (key, day) =>
    drafts.change(key, async (draft) => {
      const dayNumber = (await draft.days.findIds()).length + 1;
      if (dayNumber > GUIDE_LIMITS.days) throw guideFull('days');

      const added = await draft.days.insert({ ...day, dayNumber });
      await saveLength(draft, dayNumber);

      return added;
    }),

  change: (key, dayId, change) =>
    drafts.change(key, async ({ days }) => {
      const day = await days.update(dayId, change);
      if (!day) throw notFound('day');

      return day;
    }),

  delete: (key, dayId) =>
    drafts.change(key, async (draft) => {
      const { days, stops } = draft;
      const dayIds = await days.findIds();
      if (!dayIds.includes(dayId)) throw notFound('day');

      await photos.letGo(await stops.findPhotoIds(await stops.findIds(dayId)), draft.tx);
      await days.delete(dayId);

      const left = dayIds.filter((id) => id !== dayId);
      await days.order(left);
      await saveLength(draft, left.length);
    }),

  order: (key, dayIds) =>
    drafts.change(key, async ({ days }) => {
      const wanted = new Set(dayIds);
      const current = await days.findIds();
      if (current.length !== wanted.size || !current.every((id) => wanted.has(id))) {
        throw new AppError(409, 'DRAFT_CHANGED', 'The guide has other days by now');
      }

      await days.order(dayIds);
    }),
});

/** The length of a trip is its number of days, so nobody has to type it. */
const saveLength = (draft: OpenDraft, days: number) => draft.save({ lengthDays: days || null });
