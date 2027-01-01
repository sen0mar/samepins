import type { BoughtGuide, FullGuide, Me } from '@samepins/shared';
import { AppError } from '../../../shared/errors';
import type { GuideContents } from '../../guides';
import type { SellersService } from '../../sellers';
import type { LibraryKey, LibraryRepository } from './library.repository';

export interface LibraryService {
  /** The guides someone bought, newest first. */
  list: (buyer: Me) => Promise<BoughtGuide[]>;
  /** A 404 for everyone who may not read it, whether it exists or not. */
  read: (buyer: Me, code: string) => Promise<FullGuide>;
}

export interface LibraryServiceDeps {
  repo: LibraryRepository;
  contents: GuideContents;
  sellers: Pick<SellersService, 'isLive'>;
}

export function createLibraryService({
  repo,
  contents,
  sellers,
}: LibraryServiceDeps): LibraryService {
  // A demo account only buys demo guides, so the buyer says which money counts.
  const keyOf = (buyer: Me): LibraryKey => ({
    buyerId: buyer.id,
    livemode: sellers.isLive(buyer),
  });

  return {
    list: async (buyer) => {
      const bought = await repo.findReadable(keyOf(buyer));
      const facts = await contents.factsOf(bought.map(({ versionId }) => versionId));

      return bought.flatMap(({ boughtAt, status, versionId, ...guide }) => {
        const version = facts.get(versionId);
        if (!version || !boughtAt) return [];

        const isOnSale = status === 'published';

        return [{ ...version, ...guide, boughtAt: boughtAt.toISOString(), isOnSale }];
      });
    },

    read: async (buyer, code) => {
      const [bought] = await repo.findReadable(keyOf(buyer), code);
      if (!bought) throw new AppError(404, 'NOT_FOUND', 'There is no such guide in your library');

      return { ...(await contents.readAll(bought.versionId)), ...bought };
    },
  };
}
