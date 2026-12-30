import { legalTexts, type Db } from '@samepins/db';
import type { Language, LegalTextKind } from '@samepins/shared';
import { and, desc, eq, lte, sql } from 'drizzle-orm';

export type LegalTextRow = typeof legalTexts.$inferSelect;

export interface LegalRepository {
  findCurrent: (kind: LegalTextKind, locale: Language) => Promise<LegalTextRow | undefined>;
  findById: (id: string) => Promise<LegalTextRow | undefined>;
}

export function createLegalRepository(db: Db): LegalRepository {
  return {
    findCurrent: async (kind, locale) => {
      const [row] = await db
        .select()
        .from(legalTexts)
        .where(
          and(
            eq(legalTexts.kind, kind),
            eq(legalTexts.locale, locale),
            lte(legalTexts.publishedAt, sql`now()`),
          ),
        )
        .orderBy(desc(legalTexts.version))
        .limit(1);

      return row;
    },

    findById: async (id) => {
      const [row] = await db.select().from(legalTexts).where(eq(legalTexts.id, id));

      return row;
    },
  };
}
