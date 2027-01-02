import type { FactsPatch } from '@samepins/shared';
import type { PhotosInUse } from '../../photos';
import type { Drafts } from './drafts.service';
import { withEuros, type ToEuros } from './money';
import type { GuideKey, OpenDraft } from './repositories/draft.repository';

export interface FactsService {
  /** Changes what the patch names, and nothing else. */
  change: (key: GuideKey, patch: FactsPatch) => Promise<void>;
}

export interface FactsDeps {
  drafts: Drafts;
  photos: PhotosInUse;
  toEuros: ToEuros;
}

export const createFactsService = ({ drafts, photos, toEuros }: FactsDeps): FactsService => ({
  change: async (key, { budget, countries, ...facts }) => {
    const change = {
      ...facts,
      // No countries yet is null in the database, like every other empty fact.
      ...(countries && { countries: countries.length > 0 ? countries : null }),
      ...(budget !== undefined && (await toBudgetColumns(budget, toEuros))),
    };

    await drafts.change(key, async (draft) => {
      if (facts.coverPhotoId !== undefined) await changeCover(draft, facts.coverPhotoId, photos);

      if (Object.keys(change).length > 0) await draft.save(change);
    });
  },
});

async function toBudgetColumns(budget: FactsPatch['budget'], toEuros: ToEuros) {
  const money = budget && (await withEuros(budget, toEuros));

  return {
    budgetAmountMinor: money?.amountMinor ?? null,
    budgetCurrency: money?.currency ?? null,
    budgetEurCents: money?.eurCents ?? null,
    fxRateDate: money?.rateDate ?? null,
  };
}

async function changeCover(draft: OpenDraft, photoId: string | null, photos: PhotosInUse) {
  const [version] = await draft.content.findVersions([draft.versionId]);

  if (version?.coverPhotoId) await photos.letGo([version.coverPhotoId], draft.tx);
  if (photoId) await photos.use(draft.sellerId, [photoId], draft.tx);
}
