import { guides, guideVersions, type Db, type Tx } from '@samepins/db';
import { and, eq } from 'drizzle-orm';
import { createContentRepository, type ContentRepository } from '../../content';
import { createDaysRepository, type DaysRepository } from './days.repository';
import { createStopsRepository, type StopsRepository } from './stops.repository';

/** A guide of one seller: someone else's id finds nothing. */
export interface GuideKey {
  id: string;
  sellerId: string;
}

type VersionChange = Partial<
  Omit<typeof guideVersions.$inferInsert, 'id' | 'guideId' | 'sellerId' | 'number' | 'state'>
>;

/** A draft nobody else can change until the work on it is done. */
export interface OpenDraft {
  versionId: string;
  sellerId: string;
  days: DaysRepository;
  stops: StopsRepository;
  content: ContentRepository;
  /** Changes the facts of the trip. */
  save: (change: VersionChange) => Promise<void>;
  /** For work of another module that belongs in the same transaction. */
  tx: Tx;
}

export interface DraftRepository {
  /** Undefined, without doing the work, if this seller has no such guide or it has no draft. */
  open: <Result>(
    key: GuideKey,
    work: (draft: OpenDraft) => Promise<Result>,
  ) => Promise<{ result: Result } | undefined>;
  /** Whether this seller has such a guide. */
  hasGuide: (key: GuideKey) => Promise<boolean>;
}

export const isGuide = ({ id, sellerId }: GuideKey) =>
  and(eq(guides.id, id), eq(guides.sellerId, sellerId));

export const createDraftRepository = (db: Db): DraftRepository => ({
  open: (key, work) =>
    db.transaction(async (tx) => {
      // Changing the row also holds it, so changes that arrive together are made one by one.
      const [draft] = await tx
        .update(guideVersions)
        .set({ updatedAt: new Date() })
        .where(
          and(
            eq(guideVersions.guideId, key.id),
            eq(guideVersions.sellerId, key.sellerId),
            eq(guideVersions.state, 'draft'),
          ),
        )
        .returning({ versionId: guideVersions.id });

      return draft && { result: await work(openDraft(tx, { ...draft, ...key })) };
    }),

  hasGuide: async (key) => (await db.$count(guides, isGuide(key))) > 0,
});

function openDraft(tx: Tx, { versionId, sellerId }: { versionId: string; sellerId: string }) {
  return {
    versionId,
    sellerId,
    days: createDaysRepository(tx, versionId),
    stops: createStopsRepository(tx, { versionId, sellerId }),
    content: createContentRepository(tx),
    save: async (change: VersionChange) => {
      await tx.update(guideVersions).set(change).where(eq(guideVersions.id, versionId));
    },
    tx,
  };
}
