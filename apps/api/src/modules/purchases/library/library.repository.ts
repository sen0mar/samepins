import { guides, profiles, purchases, type Db } from '@samepins/db';
import { OWNED_STATUSES } from '@samepins/shared';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';

/** Whose library, and whether it is the one of real money or of Stripe's test mode. */
export interface LibraryKey {
  buyerId: string;
  livemode: boolean;
}

export type LibraryRepository = ReturnType<typeof createLibraryRepository>;

/**
 * The access rule (docs/database/tables-buying.md "Access rule"), and the only way to paid content:
 * bought by this person, paid with the money that counts now, and not taken down for everyone.
 */
export const createLibraryRepository = (db: Db) => ({
  findReadable: ({ buyerId, livemode }: LibraryKey, code?: string) =>
    db
      .select({
        code: guides.code,
        language: guides.language,
        status: guides.status,
        /** What they paid for, whatever is on sale now. */
        versionId: purchases.guideVersionId,
        boughtAt: purchases.paidAt,
        sellerName: profiles.displayName,
      })
      .from(purchases)
      .innerJoin(guides, eq(guides.id, purchases.guideId))
      .innerJoin(profiles, eq(profiles.userId, purchases.sellerId))
      .where(
        and(
          eq(purchases.buyerId, buyerId),
          eq(purchases.livemode, livemode),
          inArray(purchases.status, [...OWNED_STATUSES]),
          ne(guides.status, 'taken_down'),
          code === undefined ? undefined : eq(guides.code, code),
        ),
      )
      .orderBy(desc(purchases.paidAt)),
});
