import { guideDays, type Tx } from '@samepins/db';
import type { DayInput } from '@samepins/shared';
import { and, asc, eq, sql } from 'drizzle-orm';

const dayColumns = { id: guideDays.id, title: guideDays.title, notes: guideDays.notes };

type DayRow = Record<'title' | 'notes', string | null> & { id: string };

/** The days of one draft. */
export interface DaysRepository {
  /** In the order of the trip. */
  findIds: () => Promise<string[]>;
  insert: (day: DayInput & { dayNumber: number }) => Promise<DayRow>;
  /** Undefined if the draft has no such day. */
  update: (id: string, change: DayInput) => Promise<DayRow | undefined>;
  delete: (id: string) => Promise<void>;
  /** Numbers the days from 1 on. Two can swap: their order is checked when the transaction ends. */
  order: (ids: string[]) => Promise<void>;
}

export function createDaysRepository(tx: Tx, versionId: string): DaysRepository {
  const isDay = (id: string) => and(eq(guideDays.id, id), eq(guideDays.versionId, versionId));

  return {
    findIds: async () => {
      const rows = await tx
        .select({ id: guideDays.id })
        .from(guideDays)
        .where(eq(guideDays.versionId, versionId))
        .orderBy(asc(guideDays.dayNumber));

      return rows.map(({ id }) => id);
    },

    insert: async (day) => {
      const [row] = await tx
        .insert(guideDays)
        .values({ ...day, versionId })
        .returning(dayColumns);
      if (!row) throw new Error('The day was not added');

      return row;
    },

    update: async (id, change) => {
      const [row] = await tx
        .update(guideDays)
        .set({ ...change, updatedAt: new Date() })
        .where(isDay(id))
        .returning(dayColumns);

      return row;
    },

    delete: async (id) => {
      await tx.delete(guideDays).where(isDay(id));
    },

    order: async (ids) => {
      await tx.execute(sql`
        UPDATE ${guideDays} SET day_number = wanted.number
        FROM unnest(${sql.param(ids)}::uuid[]) WITH ORDINALITY AS wanted (id, number)
        WHERE ${guideDays.id} = wanted.id AND ${guideDays.versionId} = ${versionId}`);
    },
  };
}
