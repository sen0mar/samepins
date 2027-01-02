import { guideStopPhotos, guideStops, type Tx } from '@samepins/db';
import { and, asc, count, eq, inArray, isNotNull, sql } from 'drizzle-orm';

export type StopRow = typeof guideStops.$inferSelect;

type NewStop = Omit<typeof guideStops.$inferInsert, 'id' | 'versionId' | 'sellerId'>;

export type StopChange = {
  [Column in Exclude<keyof NewStop, 'position'>]?: NewStop[Column] | undefined;
};

/** The stops of one draft, and which photos they show. */
export interface StopsRepository {
  find: (ids: string[]) => Promise<StopRow[]>;
  /** In the order of the day. */
  findIds: (dayId: string) => Promise<string[]>;
  insert: (stop: NewStop) => Promise<StopRow>;
  update: (id: string, change: StopChange) => Promise<StopRow>;
  delete: (id: string) => Promise<void>;
  /** Numbers the stops of a day from 1 on. */
  order: (ids: string[]) => Promise<void>;

  /** The ids of the photos that these stops show. */
  findPhotoIds: (stopIds: string[]) => Promise<string[]>;
  /** Shows exactly these photos, in this order. */
  setPhotos: (stopId: string, photoIds: string[]) => Promise<void>;
  countPhotos: () => Promise<number>;

  /** Makes exactly these the preview stops, in this order. */
  setPreview: (ids: string[]) => Promise<void>;
}

interface StopsOwner {
  versionId: string;
  sellerId: string;
}

export function createStopsRepository(tx: Tx, owner: StopsOwner): StopsRepository {
  const isInDraft = eq(guideStops.versionId, owner.versionId);
  const isStop = (id: string) => and(eq(guideStops.id, id), isInDraft);

  return {
    find: (ids) =>
      tx
        .select()
        .from(guideStops)
        .where(and(inArray(guideStops.id, ids), isInDraft)),

    findIds: async (dayId) => {
      const rows = await tx
        .select({ id: guideStops.id })
        .from(guideStops)
        .where(and(eq(guideStops.dayId, dayId), isInDraft))
        .orderBy(asc(guideStops.position));

      return rows.map(({ id }) => id);
    },

    insert: async (stop) =>
      theOnly(
        await tx
          .insert(guideStops)
          .values({ ...stop, ...owner })
          .returning(),
      ),

    update: async (id, change) =>
      theOnly(
        await tx
          .update(guideStops)
          .set({ ...change, updatedAt: new Date() })
          .where(isStop(id))
          .returning(),
      ),

    delete: async (id) => {
      await tx.delete(guideStops).where(isStop(id));
    },

    order: async (ids) => {
      await tx.execute(sql`
        UPDATE ${guideStops} SET position = wanted.position
        FROM unnest(${sql.param(ids)}::uuid[]) WITH ORDINALITY AS wanted (id, position)
        WHERE ${guideStops.id} = wanted.id AND ${isInDraft}`);
    },

    ...photosOfStops(tx, owner),
    ...previewOfStops(tx, owner),
  };
}

const previewOfStops = (
  tx: Tx,
  { versionId }: StopsOwner,
): Pick<StopsRepository, 'setPreview'> => ({
  setPreview: async (ids) => {
    const isInDraft = eq(guideStops.versionId, versionId);

    // First nobody: two stops may not have the same place, not even for a moment.
    await tx
      .update(guideStops)
      .set({ previewPosition: null })
      .where(and(isInDraft, isNotNull(guideStops.previewPosition)));
    await tx.execute(sql`
      UPDATE ${guideStops} SET preview_position = wanted.position
      FROM unnest(${sql.param(ids)}::uuid[]) WITH ORDINALITY AS wanted (id, position)
      WHERE ${guideStops.id} = wanted.id AND ${isInDraft}`);
  },
});

type PhotosOfStops = Pick<StopsRepository, 'findPhotoIds' | 'setPhotos' | 'countPhotos'>;

const photosOfStops = (tx: Tx, { versionId, sellerId }: StopsOwner): PhotosOfStops => ({
  findPhotoIds: async (stopIds) => {
    const rows = await tx
      .select({ id: guideStopPhotos.photoId })
      .from(guideStopPhotos)
      .where(inArray(guideStopPhotos.stopId, stopIds));

    return rows.map(({ id }) => id);
  },

  setPhotos: async (stopId, photoIds) => {
    await tx.delete(guideStopPhotos).where(eq(guideStopPhotos.stopId, stopId));
    if (photoIds.length === 0) return;

    await tx
      .insert(guideStopPhotos)
      .values(
        photoIds.map((photoId, index) => ({ stopId, sellerId, photoId, position: index + 1 })),
      );
  },

  countPhotos: async () => {
    const [total] = await tx
      .select({ photos: count() })
      .from(guideStopPhotos)
      .innerJoin(guideStops, eq(guideStops.id, guideStopPhotos.stopId))
      .where(eq(guideStops.versionId, versionId));

    return total?.photos ?? 0;
  },
});

function theOnly<Row>([row]: Row[]): Row {
  if (!row) throw new Error('The stop was not saved');

  return row;
}
