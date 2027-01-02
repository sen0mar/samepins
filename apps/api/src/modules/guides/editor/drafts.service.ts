import { AppError } from '../../../shared/errors';
import type { DraftRepository, GuideKey, OpenDraft } from './repositories/draft.repository';

/** How every change to a draft starts. */
export interface Drafts {
  /**
   * Does work on the draft of a guide: all of it, or nothing if it throws. A 404 for a guide that
   * isn't theirs, a 409 for one without a draft.
   */
  change: <Result>(key: GuideKey, work: (draft: OpenDraft) => Promise<Result>) => Promise<Result>;
  /** Why there was nothing to change: throws the 404 or the 409. */
  explainMissing: (key: GuideKey) => Promise<never>;
}

export function createDrafts(repo: DraftRepository): Drafts {
  const explainMissing = async (key: GuideKey) => {
    if (await repo.hasGuide(key)) {
      throw new AppError(409, 'NO_DRAFT', 'Start a draft first: POST /guides/:id/draft');
    }

    throw notFound('guide');
  };

  return {
    explainMissing,
    change: async (key, work) =>
      ((await repo.open(key, work)) ?? (await explainMissing(key))).result,
  };
}

/** Also for what belongs to someone else: whether it is there is nobody's business. */
export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `No such ${what}`);

export const guideFull = (what: string) =>
  new AppError(409, 'GUIDE_FULL', `There is no room for more ${what}`);
