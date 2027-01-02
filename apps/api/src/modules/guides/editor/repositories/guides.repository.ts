import { guides, guideVersions, type Db, type Tx } from '@samepins/db';
import { and, desc, eq, or } from 'drizzle-orm';
import { copyVersion } from './copy-version';
import { isGuide, type GuideKey } from './draft.repository';
import { findVersionPhotoIds } from './version-photos';

type NewGuide = Pick<typeof guides.$inferInsert, 'code' | 'sellerId' | 'isDemo' | 'language'> & {
  title?: string | undefined;
};

/** A guide with the version its seller sees: the draft, or the live one. */
export type OwnGuideRow = Awaited<ReturnType<typeof selectOwn>>[number];

export interface GuidesRepository {
  /** Every guide of a seller, or one of them, each with its draft first. */
  findOwn: (sellerId: string, guideId?: string) => Promise<OwnGuideRow[]>;
  insert: (guide: NewGuide) => Promise<string>;
  /** False if this seller has no such guide. */
  setPrice: (key: GuideKey, priceCents: number) => Promise<boolean>;
  /** Copies the live version, unless there is a draft already. False if there is no such guide. */
  startDraft: (key: GuideKey) => Promise<boolean>;
  /**
   * Deletes the draft, and the guide too if it was never published. False if there is none.
   * `andThen` gets the photos it showed.
   */
  deleteDraft: (
    key: GuideKey,
    andThen: (photoIds: string[], tx: Tx) => Promise<void>,
  ) => Promise<boolean>;
}

export const createGuidesRepository = (db: Db): GuidesRepository => ({
  findOwn: (sellerId, guideId) => selectOwn(db, sellerId, guideId),

  insert: ({ title, ...guide }) =>
    db.transaction(async (tx) => {
      const [row] = await tx.insert(guides).values(guide).returning({ id: guides.id });
      if (!row) throw new Error('The guide was not added');

      const { sellerId } = guide;
      await tx.insert(guideVersions).values({ guideId: row.id, sellerId, number: 1, title });

      return row.id;
    }),

  setPrice: async (key, priceCents) => {
    const changed = await db
      .update(guides)
      .set({ priceCents, updatedAt: new Date() })
      .where(isGuide(key))
      .returning({ id: guides.id });

    return changed.length > 0;
  },

  startDraft: (key) =>
    db.transaction(async (tx) => {
      // Held until the end, so two requests don't both make a copy.
      const [guide] = await tx
        .select({ versionId: guides.currentVersionId })
        .from(guides)
        .where(isGuide(key))
        .for('update');
      if (!guide) return false;

      const drafts = await tx.$count(guideVersions, isDraftOf(key));
      if (drafts === 0 && guide.versionId) await copyVersion(tx, guide.versionId);

      return true;
    }),

  deleteDraft: (key, andThen) =>
    db.transaction(async (tx) => {
      const [draft] = await tx
        .select({ id: guideVersions.id })
        .from(guideVersions)
        .where(isDraftOf(key))
        .for('update');
      if (!draft) return false;

      await andThen(await findVersionPhotoIds(tx, draft.id), tx);
      await tx.delete(guideVersions).where(eq(guideVersions.id, draft.id));
      // Only one that was never published: the others keep their status.
      await tx.delete(guides).where(and(isGuide(key), eq(guides.status, 'draft')));

      return true;
    }),
});

const isDraftOf = ({ id, sellerId }: GuideKey) =>
  and(
    eq(guideVersions.guideId, id),
    eq(guideVersions.sellerId, sellerId),
    eq(guideVersions.state, 'draft'),
  );

const selectOwn = (db: Db, sellerId: string, guideId?: string) =>
  db
    .selectDistinctOn([guides.id], { guide: guides, version: guideVersions })
    .from(guides)
    .innerJoin(
      guideVersions,
      and(
        eq(guideVersions.guideId, guides.id),
        or(eq(guideVersions.state, 'draft'), eq(guideVersions.id, guides.currentVersionId)),
      ),
    )
    .where(and(eq(guides.sellerId, sellerId), guideId ? eq(guides.id, guideId) : undefined))
    // The draft is always the newest version.
    .orderBy(guides.id, desc(guideVersions.number));
